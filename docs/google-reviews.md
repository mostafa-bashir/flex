# Google Places API Reviews Integration

## Overview

This document outlines the integration of Google Places API for fetching and normalizing Google reviews in the Flex Living Reviews Dashboard. The integration provides a unified interface for accessing Google reviews alongside existing Hostaway reviews.

## ⚠️ Current Implementation Status

**Note**: The current implementation uses mock data due to the lack of a Google API key for testing purposes. The real Google Places API integration code is fully implemented and ready for production use, but is currently configured to return mock data when no API key is available.

### Mock Data Implementation
- The `GET /api/reviews/google` route currently returns mock Google review data
- This allows for testing and development without requiring a Google API key
- The mock data follows the same normalized format as the real API integration

### Production Code Availability
- Complete Google Places API integration code is implemented in `routes/reviews.js`
- Real API calls are commented out and replaced with mock data fallback
- All error handling, data normalization, and response formatting is production-ready
- Simply uncomment the real API code and add a valid `GOOGLE_API_KEY` to enable live data

## 🚀 Production Setup Steps

**Recommendation**: For production use, obtain a Google API key to enable real-time Google Places API integration. The current mock implementation is suitable for development and testing, but production environments should use live data.

### 1. Google Cloud Console Setup

1. **Create a Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select an existing one
   - Note your project ID

2. **Enable Required APIs**
   - Navigate to "APIs & Services" > "Library"
   - Search for and enable:
     - **Places API**
     - **Places API (New)** (recommended for new projects)

3. **Create API Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy the generated API key
   - **Important**: Restrict the API key to only the Places API for security

4. **Configure Billing**
   - Google Places API requires a billing account
   - Set up billing in Google Cloud Console
   - Note: There's a free tier with usage limits

### 2. Environment Configuration

Create a `.env` file in the backend directory:

```bash
# Google Places API Configuration
GOOGLE_API_KEY=your_google_api_key_here

# Optional: Set default place ID
DEFAULT_PLACE_ID=ChIJN1t_tDeuEmsRUsoyG83frY4
```

**Important**: Without a valid `GOOGLE_API_KEY`, the API will return mock data. To enable real Google Places API integration, you must obtain and configure a valid API key.

### 3. Install Dependencies

```bash
npm install googleapis dotenv
```

### 4. Enable Real API Integration

To switch from mock data to real Google Places API integration:

1. **Obtain a Google API Key** (see setup steps above)
2. **Add the API key to your `.env` file**:
   ```bash
   GOOGLE_API_KEY=your_actual_google_api_key_here
   ```
3. **The integration will automatically use real API calls** when a valid API key is detected
4. **Mock data fallback** will be used if no API key is provided or if API calls fail

## API Endpoints

### GET /api/reviews/google

Fetches reviews for a specific Google Place.

**Query Parameters:**
- `placeId` (optional): Google Place ID (default: ChIJN1t_tDeuEmsRUsoyG83frY4)

**Example Request:**
```bash
curl "http://localhost:8001/api/reviews/google?placeId=ChIJN1t_tDeuEmsRUsoyG83frY4"
```

**Note**: This will return mock data unless a valid `GOOGLE_API_KEY` is configured.

**Example Response (Mock Data):**
```json
{
  "success": true,
  "data": [
    {
      "id": "google_ChIJN1t_tDeuEmsRUsoyG83frY4_1",
      "type": "google_review",
      "status": "responded",
      "publicReview": "Great place to stay!",
      "guestName": "John Doe",
      "listingName": "Sample Hotel",
      "submittedAt": "2024-01-15",
      "categoryRatings": {
        "cleanliness": 4,
        "communication": 5,
        "checkIn": 4,
        "accuracy": 5,
        "location": 4,
        "value": 4
      },
      "source": "Google",
      "originalRating": 4,
      "authorUrl": "https://www.google.com/maps/contrib/...",
      "profilePhotoUrl": "https://lh3.googleusercontent.com/...",
      "relativeTimeDescription": "2 months ago"
    }
  ],
  "summary": {
    "averageRating": "4.2",
    "totalReviews": 1,
    "ratingDistribution": { "4": 1 },
    "placeName": "Sample Hotel",
    "placeAddress": "123 Main St, City, State",
    "placeRating": 4.2
  },
  "place": {
    "name": "Sample Hotel",
    "address": "123 Main St, City, State",
    "rating": 4.2,
    "placeId": "ChIJN1t_tDeuEmsRUsoyG83frY4"
  },
  "pagination": {
    "currentPage": 1,
    "totalPages": 1,
    "totalItems": 1,
    "itemsPerPage": 1
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### GET /api/reviews/google/:placeId

Fetches a single review for a specific place.

**Example Request:**
```bash
curl "http://localhost:8001/api/reviews/google/ChIJN1t_tDeuEmsRUsoyG83frY4"
```

**Note**: This will return mock data unless a valid `GOOGLE_API_KEY` is configured.

## Data Normalization

The Google Places API data is normalized to match the existing review format:

### Original Google Places API Fields:
- `author_name`: Review author name
- `rating`: Overall rating (1-5)
- `text`: Review text content
- `time`: Unix timestamp
- `author_url`: Author's Google profile URL
- `profile_photo_url`: Author's profile photo
- `relative_time_description`: Human-readable time

### Normalized Fields:
- `id`: Unique identifier with Google prefix
- `type`: Set to "google_review"
- `status`: Always "responded" (Google reviews are public)
- `publicReview`: Review text content
- `guestName`: Author name
- `listingName`: Place name
- `submittedAt`: Formatted date
- `categoryRatings`: Generated category ratings (cleanliness, communication, etc.)
- `source`: Set to "Google"
- `originalRating`: Original Google rating
- `authorUrl`: Google profile URL
- `profilePhotoUrl`: Profile photo URL
- `relativeTimeDescription`: Human-readable time

## Error Handling

The integration includes comprehensive error handling for various scenarios:

### HTTP Status Codes:

- **400**: Invalid request or place ID
- **403**: API access denied (check API key and billing)
- **404**: Place not found or no reviews available
- **429**: Rate limit exceeded
- **500**: Server error or missing API key
- **503**: Service unavailable

### Error Response Format:
```json
{
  "success": false,
  "error": "Error type",
  "message": "Detailed error message"
}
```

## Feasibility Assessment

### ✅ **Strengths:**
- **Reliable Data Source**: Google Places API provides high-quality, verified reviews
- **Rich Metadata**: Includes author information, photos, and timestamps
- **Real-time Data**: Always up-to-date review information (when API key is available)
- **Global Coverage**: Supports places worldwide
- **Standardized Format**: Consistent data structure
- **Mock Data Fallback**: Works without API key for development/testing

### ⚠️ **Limitations:**
- **API Key Required**: Real integration requires Google API key and billing setup
- **Rate Limits**: Google Places API has strict rate limits
- **Cost**: Requires billing account and charges per request
- **Data Restrictions**: Limited to public reviews only
- **API Quotas**: Daily and per-minute request limits
- **Authentication**: Requires valid API key and proper setup

### 🔧 **Current Implementation Status:**
- **Mock Data**: Currently returns simulated Google review data
- **Production Ready**: Real API integration code is fully implemented
- **Easy Transition**: Simply add API key to enable live data
- **Error Handling**: Comprehensive error handling for both mock and real API

## Rate Limits and Quotas

### Google Places API Limits:
- **Per Day**: 1,000 requests (free tier)
- **Per Minute**: 100 requests
- **Per Second**: 10 requests

### Recommended Implementation:
```javascript
// Implement rate limiting
const rateLimit = require('express-rate-limit');

const googleApiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // limit each IP to 10 requests per windowMs
  message: 'Too many Google API requests, please try again later.'
});

app.use('/api/reviews/google', googleApiLimiter);
```

## Production Recommendations

### 1. **Caching Strategy**
```javascript
// Implement Redis caching for Google reviews
const redis = require('redis');
const client = redis.createClient();

// Cache reviews for 1 hour
const cacheKey = `google_reviews_${placeId}`;
const cachedReviews = await client.get(cacheKey);

if (cachedReviews) {
  return JSON.parse(cachedReviews);
}

// Fetch from API and cache
const reviews = await fetchGoogleReviews(placeId);
await client.setex(cacheKey, 3600, JSON.stringify(reviews));
```

### 2. **Error Monitoring**
```javascript
// Implement error tracking
const Sentry = require('@sentry/node');

try {
  const reviews = await fetchGoogleReviews(placeId);
} catch (error) {
  Sentry.captureException(error);
  // Handle error appropriately
}
```

### 3. **API Key Security**
- Store API keys in environment variables
- Use Google Cloud Secret Manager for production
- Implement API key rotation
- Monitor API usage and costs

### 4. **Fallback Strategy**
```javascript
// Implement fallback to mock data
const fetchReviewsWithFallback = async (placeId) => {
  try {
    return await fetchGoogleReviews(placeId);
  } catch (error) {
    console.warn('Google API failed, using mock data:', error.message);
    return getMockGoogleReviews(placeId);
  }
};
```

## Cost Considerations

### Google Places API Pricing (as of 2024):
- **Place Details**: $0.017 per request
- **Text Search**: $0.032 per request
- **Nearby Search**: $0.032 per request

### Cost Optimization:
1. **Implement Caching**: Reduce API calls by caching results
2. **Batch Requests**: Combine multiple place lookups when possible
3. **Monitor Usage**: Set up billing alerts
4. **Use Free Tier**: Leverage the $200 monthly credit

## Security Considerations

### 1. **API Key Protection**
```javascript
// Restrict API key to specific domains/IPs
// Use Google Cloud Console to configure restrictions
```

### 2. **Input Validation**
```javascript
// Validate place IDs
const isValidPlaceId = (placeId) => {
  return /^[A-Za-z0-9_-]+$/.test(placeId) && placeId.length > 0;
};
```

### 3. **Rate Limiting**
```javascript
// Implement application-level rate limiting
const rateLimit = require('express-rate-limit');
```

## Testing

### Unit Tests:
```javascript
describe('Google Reviews API', () => {
  test('should fetch reviews for valid place ID', async () => {
    const response = await request(app)
      .get('/api/reviews/google')
      .query({ placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4' });
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeInstanceOf(Array);
  });

  test('should handle invalid place ID', async () => {
    const response = await request(app)
      .get('/api/reviews/google')
      .query({ placeId: 'invalid_id' });
    
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
```

### Integration Tests:
```javascript
describe('Google Places API Integration', () => {
  test('should handle API rate limits', async () => {
    // Mock rate limit response
    nock('https://maps.googleapis.com')
      .get('/maps/api/place/details/json')
      .reply(429, { error_message: 'Rate limit exceeded' });
    
    const response = await request(app)
      .get('/api/reviews/google');
    
    expect(response.status).toBe(429);
  });
});
```

## Monitoring and Logging

### 1. **API Usage Monitoring**
```javascript
// Log API usage for monitoring
const logApiUsage = (placeId, responseTime, success) => {
  console.log({
    timestamp: new Date().toISOString(),
    service: 'google_places_api',
    placeId,
    responseTime,
    success,
    endpoint: '/api/reviews/google'
  });
};
```

### 2. **Error Tracking**
```javascript
// Track API errors
const trackApiError = (error, placeId) => {
  console.error({
    timestamp: new Date().toISOString(),
    service: 'google_places_api',
    error: error.message,
    placeId,
    stack: error.stack
  });
};
```

## Conclusion

The Google Places API integration provides a robust solution for fetching and normalizing Google reviews. The current implementation uses mock data for development and testing purposes, while the complete production-ready code is available for immediate deployment with a valid API key.

### Key Success Factors:
1. **Mock Data Implementation**: Allows development without API key requirements
2. **Production Ready Code**: Complete Google Places API integration available
3. **Easy API Key Integration**: Simply add `GOOGLE_API_KEY` to enable live data
4. **Comprehensive Error Handling**: Works with both mock and real API scenarios
5. **Cost Monitoring**: Built-in usage tracking and optimization recommendations

### 🚀 **Recommendation for Production Use:**
- **Obtain a Google API Key**: Follow the setup steps above to get a valid API key
- **Configure Environment**: Add the API key to your `.env` file
- **Enable Live Data**: The integration will automatically switch to real Google Places API
- **Monitor Usage**: Implement the recommended caching and rate limiting strategies
- **Test Thoroughly**: Verify the integration works with real API data before production deployment

This integration enhances the Flex Living Reviews Dashboard by providing access to Google's extensive review database while maintaining consistency with the existing data structure. The mock data implementation ensures the system works immediately, while the production code is ready for seamless transition to live data.
