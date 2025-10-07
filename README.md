# Reviews Dashboard

A full-stack application for managing and viewing property reviews from multiple sources (Hostaway and Google Places) with a modern React frontend and Node.js/Express backend. Features include an admin dashboard for managing Hostaway reviews and a public-facing property reviews page displaying approved reviews.

## Project Structure

```
reviews-dashboard/
├── backend/
│   ├── data/
│   │   ├── mockData.json          # Mock Hostaway API response data
│   │   └── reviewApprovals.json   # Review approval status storage
│   ├── routes/
│   │   └── reviews.js             # Reviews API routes (Hostaway + Google)
│   ├── package.json               # Backend dependencies
│   ├── server.js                  # Express server
│   └── env.example                # Environment variables template
├── frontend/
│   ├── src/
│   │   ├── components/            # Reusable React components
│   │   │   ├── Dashboard.jsx      # Admin dashboard with dual API integration
│   │   │   ├── PropertyReviews.jsx # Public property reviews page
│   │   │   ├── ReviewCard.jsx
│   │   │   ├── SummaryStats.jsx
│   │   │   ├── LoadingSpinner.jsx
│   │   │   └── ErrorDisplay.jsx
│   │   ├── pages/                 # Page components
│   │   │   └── ReviewsPage.jsx
│   │   ├── utils/                 # Utility functions
│   │   │   └── api.js             # Axios API client with dual endpoint support
│   │   ├── App.jsx                # Main App component with navigation
│   │   ├── App.css                # Tailwind CSS imports
│   │   └── main.jsx               # React entry point
│   ├── public/
│   ├── index.html                 # HTML template
│   ├── package.json               # Frontend dependencies
│   ├── tailwind.config.js         # Tailwind CSS configuration
│   ├── postcss.config.js          # PostCSS configuration
│   └── vite.config.js             # Vite configuration
├── docs/
│   └── google-reviews.md          # Google Places API documentation
├── start-dev.sh                   # Development startup script
└── README.md
```

## Features

### 🎯 Core Functionality
- **Dual API Integration**: Fetches reviews from both Hostaway and Google Places APIs
- **Admin Dashboard**: Complete review management interface with filtering, charts, and approval controls
- **Property Reviews Page**: Public-facing page displaying only approved Hostaway reviews
- **Review Approval System**: Approve/reject Hostaway reviews with persistent storage
- **Data Normalization**: Unified data structure across different review sources

### 🎨 User Interface
- **Modern Design**: Clean, professional interface with Tailwind CSS
- **Responsive Layout**: Mobile-friendly design across all devices
- **Interactive Charts**: Bar charts for category ratings and line charts for trends
- **Real-time Updates**: Dynamic filtering and data refresh capabilities
- **Loading States**: Comprehensive loading indicators and error handling

### 🔧 Technical Features
- **Component Architecture**: Modular, reusable React components
- **API Client**: Axios-based HTTP client with error handling
- **State Management**: React hooks for efficient state handling
- **Mock Data Support**: Fallback to mock data when APIs are unavailable
- **Environment Configuration**: Flexible configuration via environment variables

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Google Places API key (optional - see Google API Setup section)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd reviews-dashboard
   ```

2. **Install Backend Dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Install Frontend Dependencies**
   ```bash
   cd frontend
   npm install
   ```

### Environment Setup

1. **Configure Environment Variables**
   ```bash
   cd backend
   cp env.example .env
   ```

2. **Edit the `.env` file** with your configuration:
   ```env
   # Google Places API Configuration (optional)
   GOOGLE_API_KEY=your_google_api_key_here
   
   # Optional: Set default place ID for Google Places API
   DEFAULT_PLACE_ID=ChIJN1t_tDeuEmsRUsoyG83frY4
   
   # Server Configuration
   PORT=8008
   NODE_ENV=development
   ```

### Running the Application

#### Option 1: Quick Start (Both Services)
```bash
# From project root
./start-dev.sh
```

#### Option 2: Manual Setup

1. **Start the Backend Server**
   ```bash
   cd backend
   npm start
   # or for development with auto-reload:
   npm run dev
   ```
   The backend will run on `http://localhost:8008`

2. **Start the Frontend Development Server**
   ```bash
   cd frontend
   npm run dev
   ```
   The frontend will run on `http://localhost:5173` (Vite default)

3. **Access the Application**
   - Admin Dashboard: `http://localhost:5173` (default view)
   - Property Reviews: Navigate using the top navigation bar

## Google Places API Setup

### Getting a Google Places API Key

1. **Create a Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select an existing one

2. **Enable the Places API**
   - Navigate to "APIs & Services" > "Library"
   - Search for "Places API" and enable it
   - Also enable "Places API (New)" for the latest features

3. **Create API Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy the generated API key

4. **Configure API Key Restrictions (Recommended)**
   - Click on your API key to edit it
   - Under "Application restrictions", select "HTTP referrers"
   - Add your domain(s) (e.g., `localhost:8008/*`)
   - Under "API restrictions", select "Restrict key" and choose "Places API"

5. **Add API Key to Environment**
   ```bash
   # In backend/.env
   GOOGLE_API_KEY=your_actual_api_key_here
   ```

### Mock Data Fallback

**Note**: If no Google API key is provided, the application will use mock data for Google reviews. This ensures the application works out-of-the-box for development and testing purposes.

The mock data includes:
- Sample Google Places reviews
- Realistic review content and ratings
- Proper data structure matching the Google Places API format

### API Endpoints

#### Hostaway Reviews
- `GET /api/reviews/hostaway` - Get all Hostaway reviews
- `GET /api/reviews/hostaway/:id` - Get specific Hostaway review by ID
- `POST /api/reviews/approve` - Approve or reject a review
- `GET /api/reviews/approve/:id` - Get approval status of a review

#### Google Reviews
- `GET /api/reviews/google` - Get Google Places reviews (uses default place ID)
- `GET /api/reviews/google/:placeId` - Get reviews for specific place ID

#### System
- `GET /health` - Health check endpoint
- `GET /` - API information and available endpoints

## Technologies Used

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **CORS** - Cross-origin resource sharing
- **Google Places API** - Integration with Google Places for review data
- **Lodash** - Utility library for data manipulation
- **Axios** - HTTP client (for Google API calls)

### Frontend
- **React 18** - UI library with hooks
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Material-UI** - React component library
- **Chart.js** - Data visualization library
- **Axios** - HTTP client for API calls

## Google Reviews Feature

### Overview
The dashboard includes comprehensive Google Places API integration that allows you to:

- **Fetch Real Reviews**: Pull actual reviews from Google Places for any location
- **Unified Dashboard**: View both Hostaway and Google reviews in a single interface
- **Source Identification**: Clear visual distinction between review sources
- **Data Normalization**: Consistent data structure across different review platforms

### Features in the Dashboard

1. **Dual API Integration**
   - Simultaneously fetches from Hostaway and Google Places APIs
   - Merges data into a unified review list
   - Handles API failures gracefully with fallback to mock data

2. **Source Column**
   - Color-coded chips identifying review source
   - Hostaway reviews: Blue chips with approval controls
   - Google reviews: Gray chips (read-only)

3. **Review Management**
   - Hostaway reviews: Full approval/rejection workflow
   - Google reviews: Read-only display (no approval needed)
   - Persistent approval status storage

4. **Data Normalization**
   - Unified field names across sources (`name`, `reviewText`)
   - Consistent rating scales and category structures
   - Compatible data format for charts and filtering

### Usage in Property Reviews Page

The Property Reviews page specifically focuses on **approved Hostaway reviews only**, excluding Google reviews per the assessment requirements. This provides a clean, curated view of manager-approved reviews for public display.

## Development Scripts

### Backend
- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon

### Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

### Project Root
- `./start-dev.sh` - Start both backend and frontend services

## Mock Data

The application uses comprehensive mock data for development and testing:

### Hostaway Mock Data (`backend/data/mockData.json`)
- Guest reviews with ratings and text
- Property information and booking details
- Host responses and approval status
- Summary statistics and pagination metadata
- Category ratings (cleanliness, communication, etc.)

### Google Reviews Mock Data
- Automatically generated when Google API key is not provided
- Realistic review content and ratings
- Proper Google Places API data structure
- Author information and profile photos
- Time-based review data

## Application Pages

### 1. Admin Dashboard (`/`)
- **Dual API Integration**: Fetches from both Hostaway and Google APIs
- **Review Management**: Approve/reject Hostaway reviews
- **Advanced Filtering**: Filter by rating, category, date
- **Data Visualization**: Interactive charts and statistics
- **Source Identification**: Clear distinction between review sources

### 2. Property Reviews (`/property-reviews`)
- **Approved Reviews Only**: Shows only manager-approved Hostaway reviews
- **Modern Property Layout**: Professional property listing design
- **Guest-Facing Interface**: Clean, public-friendly review display
- **Review Summary**: Statistics and rating breakdowns

## Troubleshooting

### Common Issues

1. **Google API Errors**
   - Ensure `GOOGLE_API_KEY` is set in `.env`
   - Check API key restrictions and billing
   - Verify Places API is enabled in Google Cloud Console

2. **Port Conflicts**
   - Backend runs on port 8008 by default
   - Frontend runs on port 5173 (Vite default)
   - Update ports in `.env` if needed

3. **CORS Issues**
   - Backend includes CORS middleware
   - Ensure frontend URL is whitelisted if needed

### Development Tips

- Use `npm run dev` for hot reloading during development
- Check browser console for API errors
- Monitor backend logs for debugging
- Use mock data for offline development

## Future Enhancements

- Real Hostaway API integration
- User authentication and role management
- Advanced review filtering and search
- Real-time notifications
- Export functionality (CSV, PDF)
- Multi-property support
- Review analytics and insights
- Email notifications for new reviews
