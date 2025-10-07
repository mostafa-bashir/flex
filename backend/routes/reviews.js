const express = require('express');
const router = express.Router();
const _ = require('lodash');
const fs = require('fs').promises;
const path = require('path');
const { google } = require('googleapis');
require('dotenv').config();
const mockData = require('../data/mockData.json');

// In-memory store for review approval status
let reviewApprovals = {};

// GET /api/reviews/hostaway
router.get('/hostaway', (req, res) => {
  try {
    // Simulate API delay
    setTimeout(() => {
      // Handle edge cases: check if mockData exists and has data array
      if (!mockData || !Array.isArray(mockData.data)) {
        return res.status(500).json({
          success: false,
          error: 'Invalid data format',
          message: 'Mock data is not in the expected format'
        });
      }

      // Handle empty data case
      if (mockData.data.length === 0) {
        return res.json({
          success: true,
          data: [],
          pagination: mockData.pagination || { currentPage: 1, totalPages: 0, totalItems: 0, itemsPerPage: 10 },
          summary: mockData.summary || { averageRating: 0, totalReviews: 0, ratingDistribution: {} },
          timestamp: new Date().toISOString()
        });
      }

      // Normalize the data to match the required format
      const normalizedReviews = mockData.data.map((review, index) => {
        // Handle missing or invalid review data
        if (!review || typeof review !== 'object') {
          console.warn(`Invalid review data at index ${index}:`, review);
          return null;
        }

        // Generate category ratings based on overall rating with fallbacks
        const baseRating = typeof review.rating === 'number' ? review.rating : 0;
        const generateCategoryRating = (base) => {
          const variation = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
          return Math.max(1, Math.min(10, (base * 2) + variation));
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
          id: review.id || index + 1, // Fallback to index-based ID
          type: 'guest_review', // Default type for all reviews
          status: review.response ? 'responded' : 'pending_response',
          publicReview: review.reviewText || '',
          guestName: review.guestName || 'Anonymous',
          listingName: review.propertyName || 'Unknown Property',
          submittedAt: review.reviewDate || new Date().toISOString().split('T')[0],
          categoryRatings: categoryRatings
        };
      }).filter(review => review !== null); // Remove any null entries from invalid data

      // Apply query parameter filters
      let filteredReviews = normalizedReviews;

      // Filter by rating (category rating threshold)
      if (req.query.rating) {
        const ratingThreshold = parseFloat(req.query.rating);
        if (isNaN(ratingThreshold) || ratingThreshold < 1 || ratingThreshold > 10) {
          return res.status(400).json({
            success: false,
            error: 'Invalid rating parameter',
            message: 'Rating must be a number between 1 and 10'
          });
        }

        filteredReviews = _.filter(filteredReviews, (review) => {
          const avgRating = _.mean(_.values(review.categoryRatings));
          return avgRating >= ratingThreshold;
        });
      }

      // Filter by specific category
      if (req.query.category) {
        const validCategories = ['cleanliness', 'communication', 'checkIn', 'accuracy', 'location', 'value'];
        if (!validCategories.includes(req.query.category)) {
          return res.status(400).json({
            success: false,
            error: 'Invalid category parameter',
            message: `Category must be one of: ${validCategories.join(', ')}`
          });
        }

        const categoryThreshold = req.query.categoryRating ? parseFloat(req.query.categoryRating) : 1;
        if (isNaN(categoryThreshold) || categoryThreshold < 1 || categoryThreshold > 10) {
          return res.status(400).json({
            success: false,
            error: 'Invalid categoryRating parameter',
            message: 'Category rating must be a number between 1 and 10'
          });
        }

        filteredReviews = _.filter(filteredReviews, (review) => {
          return review.categoryRatings[req.query.category] >= categoryThreshold;
        });
      }

      // Filter by date (reviews after a specific date)
      if (req.query.date) {
        const filterDate = new Date(req.query.date);
        if (isNaN(filterDate.getTime())) {
          return res.status(400).json({
            success: false,
            error: 'Invalid date parameter',
            message: 'Date must be in valid format (YYYY-MM-DD)'
          });
        }

        filteredReviews = _.filter(filteredReviews, (review) => {
          const reviewDate = new Date(review.submittedAt);
          return reviewDate >= filterDate;
        });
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

      res.json({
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
        timestamp: new Date().toISOString()
      });
    }, 100); // 100ms delay to simulate real API
  } catch (error) {
    console.error('Error processing reviews:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch reviews',
      message: error.message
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
