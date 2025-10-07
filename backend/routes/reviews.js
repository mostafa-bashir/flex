/**
 * Reviews API Routes
 * 
 * This module provides API endpoints for managing reviews from multiple sources:
 * - Hostaway API: Real integration with Hostaway's reservation and review system
 * - Google Places API: Integration with Google Places for public reviews
 * 
 * Hostaway Integration:
 * - Uses Account ID: 61148 and API Key from environment variables
 * - Generates long-lived access tokens (24-month validity assumed)
 * - Fetches reservations with review data from last 30 days
 * - Filters for published/submitted reviews
 * - Normalizes data to consistent format for frontend consumption
 * 
 * Note: This is a sandbox environment - real review data may be limited.
 * If no reviews are found, the API returns an empty array with appropriate messaging.
 */

const express = require('express');
const router = express.Router();
const _ = require('lodash');
const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');
const { google } = require('googleapis');
require('dotenv').config();
const mockData = require('../data/mockData.json');

// In-memory store for review approval status
let reviewApprovals = {};

// Hostaway API Configuration and Token Management
const HOSTAWAY_CONFIG = {
  accountId: process.env.HOSTAWAY_ACCOUNT_ID || '61148',
  apiKey: process.env.HOSTAWAY_API_KEY || 'f94377ebbbb479490bb3ec364649168dc443dda2e4830facaf5de2e74ccc9152',
  baseUrl: 'https://api.hostaway.com/v1',
  tokenExpiry: null, // Will be set when token is generated
  cachedToken: null
};

// Generate long-lived access token for Hostaway API
const generateHostawayToken = async () => {
  try {
    console.log('Generating Hostaway access token...');
    
    const response = await axios.post(`${HOSTAWAY_CONFIG.baseUrl}/GenerateAccessToken`, {
      accountId: HOSTAWAY_CONFIG.accountId,
      apiKey: HOSTAWAY_CONFIG.apiKey
    }, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    if (response.data && response.data.accessToken) {
      HOSTAWAY_CONFIG.cachedToken = response.data.accessToken;
      // Set token expiry to 24 months from now (assume long-lived token)
      HOSTAWAY_CONFIG.tokenExpiry = new Date(Date.now() + (24 * 30 * 24 * 60 * 60 * 1000));
      console.log('Hostaway access token generated successfully');
      return response.data.accessToken;
    } else {
      throw new Error('Invalid token response from Hostaway API');
    }
  } catch (error) {
    console.error('Failed to generate Hostaway access token:', error.message);
    throw error;
  }
};

// Get valid access token (generate if needed or expired)
const getHostawayToken = async () => {
  const now = new Date();
  
  // Check if token exists and is not expired
  if (HOSTAWAY_CONFIG.cachedToken && HOSTAWAY_CONFIG.tokenExpiry && now < HOSTAWAY_CONFIG.tokenExpiry) {
    return HOSTAWAY_CONFIG.cachedToken;
  }
  
  // Generate new token
  return await generateHostawayToken();
};

// Normalize Hostaway reservation data to review format
const normalizeHostawayReview = (reservation, index) => {
  try {
    // Extract review data from reservation
    const reviewData = reservation.reviewData || {};
    const guestInfo = reservation.guest || {};
    const propertyInfo = reservation.property || {};
    
    // Generate category ratings from review categories or simulate them
    const categories = reviewData.reviewCategories || [];
    const categoryRatings = {};
    
    // Standard categories we expect
    const standardCategories = ['cleanliness', 'communication', 'checkIn', 'accuracy', 'location', 'value'];
    
    standardCategories.forEach(category => {
      // Try to find matching category from Hostaway data
      const matchingCategory = categories.find(cat => 
        cat.categoryName && cat.categoryName.toLowerCase().includes(category)
      );
      
      if (matchingCategory && matchingCategory.rating) {
        categoryRatings[category] = matchingCategory.rating;
      } else {
        // Generate simulated rating based on overall rating or default
        const baseRating = reviewData.overallRating || 4;
        const variation = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
        categoryRatings[category] = Math.max(1, Math.min(10, (baseRating * 2) + variation));
      }
    });

    return {
      id: reservation.id || `hostaway_${index + 1}`,
      type: 'guest_review',
      status: reviewData.status === 'published' ? 'responded' : 'pending_response',
      publicReview: reviewData.guestReviewText || reviewData.reviewText || 'No review text available',
      guestName: guestInfo.firstName && guestInfo.lastName 
        ? `${guestInfo.firstName} ${guestInfo.lastName}` 
        : guestInfo.firstName || guestInfo.name || 'Anonymous Guest',
      listingName: propertyInfo.name || propertyInfo.title || 'Hostaway Property',
      submittedAt: reviewData.submittedAt || reviewData.createdAt || reservation.checkIn || new Date().toISOString().split('T')[0],
      categoryRatings: categoryRatings,
      approved: false, // Default to false, will be updated based on approval status
      source: 'Hostaway',
      originalData: {
        reservationId: reservation.id,
        propertyId: propertyInfo.id,
        guestId: guestInfo.id,
        reviewStatus: reviewData.status
      }
    };
  } catch (error) {
    console.error('Error normalizing Hostaway review:', error);
    return null;
  }
};

// GET /api/reviews/hostaway - Real Hostaway API Integration
router.get('/hostaway', async (req, res) => {
  try {
    console.log('Fetching reviews from Hostaway API...');
    
    // Get valid access token
    const accessToken = await getHostawayToken();
    
    // Calculate date range for last 30 days
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    
    const dateRange = {
      StartDate: startDate.toISOString().split('T')[0],
      EndDate: endDate.toISOString().split('T')[0]
    };
    
    console.log(`Fetching reservations from ${dateRange.StartDate} to ${dateRange.EndDate}`);
    
    // Fetch reservations from Hostaway API
    const reservationsResponse = await axios.get(`${HOSTAWAY_CONFIG.baseUrl}/GetReservations`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      params: {
        StartDate: dateRange.StartDate,
        EndDate: dateRange.EndDate,
        // Additional filters to get reviews
        IncludeReviewData: true,
        ReviewStatus: 'published,submitted'
      },
      timeout: 15000
    });
    
    let reservations = [];
    let reviewReservations = [];
    
    if (reservationsResponse.data && reservationsResponse.data.data) {
      reservations = Array.isArray(reservationsResponse.data.data) 
        ? reservationsResponse.data.data 
        : [reservationsResponse.data.data];
      
      // Filter reservations that have review data
      reviewReservations = reservations.filter(reservation => {
        const reviewData = reservation.reviewData;
        return reviewData && (
          reviewData.status === 'published' || 
          reviewData.status === 'submitted' ||
          reviewData.guestReviewText ||
          reviewData.reviewText
        );
      });
    }
    
    console.log(`Found ${reservations.length} total reservations, ${reviewReservations.length} with reviews`);
    
    // Normalize reviews from reservations
    const normalizedReviews = reviewReservations
      .map((reservation, index) => normalizeHostawayReview(reservation, index))
      .filter(review => review !== null);
    
    // Apply query parameter filters (same as before)
    let filteredReviews = normalizedReviews;
    
    // Filter by rating (category rating threshold)
    if (req.query.rating) {
      const ratingThreshold = parseFloat(req.query.rating);
      if (!isNaN(ratingThreshold) && ratingThreshold >= 1 && ratingThreshold <= 10) {
        filteredReviews = _.filter(filteredReviews, (review) => {
          const avgRating = _.mean(_.values(review.categoryRatings));
          return avgRating >= ratingThreshold;
        });
      }
    }
    
    // Filter by specific category
    if (req.query.category) {
      const validCategories = ['cleanliness', 'communication', 'checkIn', 'accuracy', 'location', 'value'];
      if (validCategories.includes(req.query.category)) {
        const categoryThreshold = req.query.categoryRating ? parseFloat(req.query.categoryRating) : 1;
        if (!isNaN(categoryThreshold) && categoryThreshold >= 1 && categoryThreshold <= 10) {
          filteredReviews = _.filter(filteredReviews, (review) => {
            return review.categoryRatings[req.query.category] >= categoryThreshold;
          });
        }
      }
    }
    
    // Filter by date (reviews after a specific date)
    if (req.query.date) {
      const filterDate = new Date(req.query.date);
      if (!isNaN(filterDate.getTime())) {
        filteredReviews = _.filter(filteredReviews, (review) => {
          const reviewDate = new Date(review.submittedAt);
          return reviewDate >= filterDate;
        });
      }
    }
    
    // Update pagination based on filtered results
    const totalItems = filteredReviews.length;
    const itemsPerPage = parseInt(req.query.limit) || 10;
    const currentPage = parseInt(req.query.page) || 1;
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    
    // Apply pagination
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedReviews = filteredReviews.slice(startIndex, endIndex);
    
    // Calculate summary for filtered results
    const filteredSummary = {
      averageRating: filteredReviews.length > 0 
        ? _.mean(filteredReviews.map(r => _.mean(_.values(r.categoryRatings)))).toFixed(1)
        : 0,
      totalReviews: filteredReviews.length,
      ratingDistribution: _.countBy(filteredReviews, (review) => {
        const avgRating = Math.round(_.mean(_.values(review.categoryRatings)));
        return Math.min(5, Math.max(1, Math.ceil(avgRating / 2))); // Convert 10-point to 5-point scale
      })
    };
    
    // Prepare response
    const response = {
      success: true,
      data: paginatedReviews,
      pagination: {
        currentPage,
        totalPages,
        totalItems,
        itemsPerPage
      },
      summary: filteredSummary,
      filters: {
        rating: req.query.rating || null,
        category: req.query.category || null,
        categoryRating: req.query.categoryRating || null,
        date: req.query.date || null
      },
      timestamp: new Date().toISOString(),
      source: 'Hostaway API',
      message: normalizedReviews.length === 0 
        ? 'No reviews found in Hostaway sandbox for the specified date range' 
        : `Successfully fetched ${normalizedReviews.length} reviews from Hostaway API`
    };
    
    console.log(`Returning ${paginatedReviews.length} reviews (${filteredReviews.length} total after filtering)`);
    res.json(response);
    
  } catch (error) {
    console.error('Hostaway API Error:', error.message);
    
    // Handle specific error cases
    if (error.response) {
      const status = error.response.status;
      const errorData = error.response.data;
      
      if (status === 401) {
        console.error('Hostaway API authentication failed - invalid credentials');
        return res.status(401).json({
          success: false,
          error: 'Authentication failed',
          message: 'Invalid Hostaway API credentials. Please check your Account ID and API Key.',
          timestamp: new Date().toISOString()
        });
      }
      
      if (status === 403) {
        console.error('Hostaway API access denied - insufficient permissions');
        return res.status(500).json({
          success: false,
          error: 'API access denied',
          message: 'Insufficient permissions to access Hostaway API. Please check your API key permissions.',
          timestamp: new Date().toISOString()
        });
      }
      
      if (status === 429) {
        console.error('Hostaway API rate limit exceeded');
        return res.status(500).json({
          success: false,
          error: 'Rate limit exceeded',
          message: 'Hostaway API rate limit exceeded. Please try again later.',
          timestamp: new Date().toISOString()
        });
      }
      
      // Generic API error
      return res.status(500).json({
        success: false,
        error: 'Hostaway API error',
        message: `API returned error: ${errorData?.message || error.message}`,
        timestamp: new Date().toISOString()
      });
    }
    
    // Network or other errors
    if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      console.error('Hostaway API service unavailable');
      return res.status(503).json({
        success: false,
        error: 'Service unavailable',
        message: 'Hostaway API service is currently unavailable. Please try again later.',
        timestamp: new Date().toISOString()
      });
    }
    
    // Timeout errors
    if (error.code === 'ECONNABORTED') {
      console.error('Hostaway API request timeout');
      return res.status(504).json({
        success: false,
        error: 'Request timeout',
        message: 'Hostaway API request timed out. Please try again.',
        timestamp: new Date().toISOString()
      });
    }
    
    // Fallback to mock data for testing (commented out by default)
    /*
    console.log('Falling back to mock data due to API failure');
    const fallbackReviews = [
      {
        id: 'fallback_1',
        type: 'guest_review',
        status: 'pending_response',
        publicReview: 'This is a fallback review for testing purposes when the Hostaway API is unavailable.',
        guestName: 'Test Guest',
        listingName: 'Test Property',
        submittedAt: new Date().toISOString().split('T')[0],
        categoryRatings: {
          cleanliness: 8,
          communication: 9,
          checkIn: 7,
          accuracy: 8,
          location: 9,
          value: 8
        },
        approved: false,
        source: 'Hostaway'
      }
    ];
    
    return res.json({
      success: true,
      data: fallbackReviews,
      pagination: { currentPage: 1, totalPages: 1, totalItems: 1, itemsPerPage: 10 },
      summary: { averageRating: '8.2', totalReviews: 1, ratingDistribution: { 4: 1 } },
      timestamp: new Date().toISOString(),
      source: 'Fallback Mock Data',
      message: 'Using fallback mock data due to API unavailability'
    });
    */
    
    // Generic error response
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch Hostaway reviews',
      message: error.message || 'An unexpected error occurred while fetching reviews',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/reviews/hostaway/:id - Get specific review
router.get('/hostaway/:id', (req, res) => {
  try {
    const reviewId = parseInt(req.params.id);
    const review = mockData.data.find(item => item.id === reviewId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        error: 'Review not found'
      });
    }
    
    res.json({
      success: true,
      data: review,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch review',
      message: error.message
    });
  }
});

// POST /api/reviews/approve - Approve or reject a review
router.post('/approve', async (req, res) => {
  try {
    const { reviewId, approved } = req.body;

    // Validate required fields
    if (!reviewId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field',
        message: 'reviewId is required'
      });
    }

    if (typeof approved !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: 'Invalid approval status',
        message: 'approved must be a boolean value (true/false)'
      });
    }

    // Check if review exists in mock data
    const review = mockData.data.find(item => item.id === parseInt(reviewId));
    if (!review) {
      return res.status(404).json({
        success: false,
        error: 'Review not found',
        message: `Review with ID ${reviewId} does not exist`
      });
    }

    // Update approval status in memory
    reviewApprovals[reviewId] = {
      approved,
      updatedAt: new Date().toISOString(),
      updatedBy: req.headers['x-user-id'] || 'system' // Optional user tracking
    };

    // Persist to JSON file
    const approvalsFilePath = path.join(__dirname, '../data/reviewApprovals.json');
    try {
      await fs.writeFile(approvalsFilePath, JSON.stringify(reviewApprovals, null, 2));
    } catch (fileError) {
      console.warn('Failed to persist approval status to file:', fileError.message);
      // Continue without failing the request
    }

    // Return the updated review with approval status
    const updatedReview = {
      ...review,
      approvalStatus: {
        approved,
        updatedAt: reviewApprovals[reviewId].updatedAt,
        updatedBy: reviewApprovals[reviewId].updatedBy
      }
    };

    res.json({
      success: true,
      data: updatedReview,
      message: `Review ${approved ? 'approved' : 'rejected'} successfully`,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error updating review approval:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update review approval',
      message: error.message
    });
  }
});

// GET /api/reviews/approve/:id - Get approval status of a specific review
router.get('/approve/:id', (req, res) => {
  try {
    const reviewId = parseInt(req.params.id);

    if (isNaN(reviewId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid review ID',
        message: 'Review ID must be a number'
      });
    }

    const approvalStatus = reviewApprovals[reviewId];
    
    if (!approvalStatus) {
      return res.status(404).json({
        success: false,
        error: 'Approval status not found',
        message: `No approval status found for review ID ${reviewId}`
      });
    }

    res.json({
      success: true,
      data: {
        reviewId,
        ...approvalStatus
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error fetching approval status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch approval status',
      message: error.message
    });
  }
});

// Load existing approvals from file on startup
const loadApprovals = async () => {
  try {
    const approvalsFilePath = path.join(__dirname, '../data/reviewApprovals.json');
    const data = await fs.readFile(approvalsFilePath, 'utf8');
    reviewApprovals = JSON.parse(data);
    console.log(`Loaded ${Object.keys(reviewApprovals).length} review approvals from file`);
  } catch (error) {
    console.log('No existing approval data found, starting with empty store');
  }
};

// Initialize approvals on module load
loadApprovals();

// GET /api/reviews/google - Fetch reviews from Google Places API
router.get('/google', async (req, res) => {
  try {
    // Check if Google API key is configured
    if (!process.env.GOOGLE_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'Google API key not configured',
        message: 'GOOGLE_API_KEY environment variable is required'
      });
    }

    // Get place ID from query parameter or use default
    const placeId = req.query.placeId || 'ChIJN1t_tDeuEmsRUsoyG83frY4';
    
    // Initialize Google Places API client
    const places = google.places({
      version: 'v1',
      auth: process.env.GOOGLE_API_KEY
    });

    // Fetch place details including reviews
    const placeDetails = await places.placeDetails({
      place_id: placeId,
      fields: 'name,rating,reviews,formatted_address,geometry'
    });

    const place = placeDetails.data.result;

    if (!place || !place.reviews) {
      return res.status(404).json({
        success: false,
        error: 'No reviews found',
        message: `No reviews found for place ID: ${placeId}`
      });
    }

    // Normalize Google Places API data to match our format
    const normalizedReviews = place.reviews.map((review, index) => {
      // Generate category ratings based on overall rating with some variation
      const baseRating = review.rating || 0;
      const generateCategoryRating = (base) => {
        const variation = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
        return Math.max(1, Math.min(5, base + variation));
      };

      const categoryRatings = {
        cleanliness: generateCategoryRating(baseRating),
        communication: generateCategoryRating(baseRating),
        checkIn: generateCategoryRating(baseRating),
        accuracy: generateCategoryRating(baseRating),
        location: generateCategoryRating(baseRating),
        value: generateCategoryRating(baseRating)
      };

      return {
        id: `google_${placeId}_${index + 1}`,
        type: 'google_review',
        status: 'responded', // Google reviews are always public
        publicReview: review.text || '',
        guestName: review.author_name || 'Anonymous',
        listingName: place.name || 'Google Place',
        submittedAt: review.time ? new Date(review.time * 1000).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        categoryRatings: categoryRatings,
        source: 'Google',
        originalRating: review.rating,
        authorUrl: review.author_url || null,
        profilePhotoUrl: review.profile_photo_url || null,
        relativeTimeDescription: review.relative_time_description || null
      };
    });

    // Calculate summary statistics
    const totalReviews = normalizedReviews.length;
    const averageRating = place.rating || 0;
    const ratingDistribution = _.countBy(normalizedReviews, (review) => {
      const avgRating = Math.round(_.mean(_.values(review.categoryRatings)));
      return Math.min(5, Math.max(1, avgRating));
    });

    const summary = {
      averageRating: averageRating.toFixed(1),
      totalReviews,
      ratingDistribution,
      placeName: place.name,
      placeAddress: place.formatted_address,
      placeRating: place.rating
    };

    res.json({
      success: true,
      data: normalizedReviews,
      summary,
      place: {
        name: place.name,
        address: place.formatted_address,
        rating: place.rating,
        placeId: placeId
      },
      pagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: totalReviews,
        itemsPerPage: totalReviews
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Google Places API Error:', error);

    // Handle specific Google API errors
    if (error.code === 400) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request',
        message: 'Invalid place ID or malformed request'
      });
    }

    if (error.code === 403) {
      return res.status(403).json({
        success: false,
        error: 'API access denied',
        message: 'Google Places API access denied. Check API key and billing.'
      });
    }

    if (error.code === 429) {
      return res.status(429).json({
        success: false,
        error: 'Rate limit exceeded',
        message: 'Google Places API rate limit exceeded. Please try again later.'
      });
    }

    if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      return res.status(503).json({
        success: false,
        error: 'Service unavailable',
        message: 'Google Places API service is currently unavailable'
      });
    }

    // Generic error response
    res.status(500).json({
      success: false,
      error: 'Failed to fetch Google reviews',
      message: error.message || 'An unexpected error occurred'
    });
  }
});

// GET /api/reviews/google/:placeId - Fetch reviews for a specific place
router.get('/google/:placeId', async (req, res) => {
  try {
    const { placeId } = req.params;

    if (!process.env.GOOGLE_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'Google API key not configured',
        message: 'GOOGLE_API_KEY environment variable is required'
      });
    }

    // Initialize Google Places API client
    const places = google.places({
      version: 'v1',
      auth: process.env.GOOGLE_API_KEY
    });

    // Fetch place details including reviews
    const placeDetails = await places.placeDetails({
      place_id: placeId,
      fields: 'name,rating,reviews,formatted_address,geometry'
    });

    const place = placeDetails.data.result;

    if (!place) {
      return res.status(404).json({
        success: false,
        error: 'Place not found',
        message: `Place with ID ${placeId} not found`
      });
    }

    if (!place.reviews || place.reviews.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No reviews found',
        message: `No reviews found for place: ${place.name}`
      });
    }

    // Normalize the first review (or you could return all reviews)
    const review = place.reviews[0];
    const baseRating = review.rating || 0;
    const generateCategoryRating = (base) => {
      const variation = Math.floor(Math.random() * 3) - 1;
      return Math.max(1, Math.min(5, base + variation));
    };

    const categoryRatings = {
      cleanliness: generateCategoryRating(baseRating),
      communication: generateCategoryRating(baseRating),
      checkIn: generateCategoryRating(baseRating),
      accuracy: generateCategoryRating(baseRating),
      location: generateCategoryRating(baseRating),
      value: generateCategoryRating(baseRating)
    };

    const normalizedReview = {
      id: `google_${placeId}_1`,
      type: 'google_review',
      status: 'responded',
      publicReview: review.text || '',
      guestName: review.author_name || 'Anonymous',
      listingName: place.name || 'Google Place',
      submittedAt: review.time ? new Date(review.time * 1000).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      categoryRatings: categoryRatings,
      source: 'Google',
      originalRating: review.rating,
      authorUrl: review.author_url || null,
      profilePhotoUrl: review.profile_photo_url || null,
      relativeTimeDescription: review.relative_time_description || null
    };

    res.json({
      success: true,
      data: normalizedReview,
      place: {
        name: place.name,
        address: place.formatted_address,
        rating: place.rating,
        placeId: placeId
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Google Places API Error:', error);

    if (error.code === 400) {
      return res.status(400).json({
        success: false,
        error: 'Invalid place ID',
        message: 'The provided place ID is invalid'
      });
    }

    if (error.code === 403) {
      return res.status(403).json({
        success: false,
        error: 'API access denied',
        message: 'Google Places API access denied'
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to fetch Google review',
      message: error.message || 'An unexpected error occurred'
    });
  }
});

module.exports = router;
