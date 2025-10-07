import React, { useState, useEffect, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Button,
  Chip,
  Box,
  Grid,
  Typography,
  Card,
  CardContent,
  IconButton,
  Tooltip,
  Alert,
  Snackbar
} from '@mui/material';
import {
  CheckCircle,
  Cancel,
  Refresh,
  FilterList
} from '@mui/icons-material';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip as ChartTooltip,
  Legend,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { reviewsAPI } from '../utils/api';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  ChartTooltip,
  Legend
);

const Dashboard = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  // Filter states
  const [filters, setFilters] = useState({
    rating: '',
    category: '',
    categoryRating: '',
    date: ''
  });

  // Fetch reviews on component mount
  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const response = await reviewsAPI.getReviews();
      
      // Merge and normalize reviews from both sources
      const mergedReviews = mergeReviewsData(response.data.hostaway, response.data.google);
      setReviews(mergedReviews);
      setError(null);
    } catch (err) {
      setError('Failed to fetch reviews');
      console.error('Error fetching reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  // Function to merge and normalize reviews from both sources
  const mergeReviewsData = (hostawayData, googleData) => {
    const normalizedHostawayReviews = hostawayData.data.map(review => ({
      ...review,
      source: 'Hostaway',
      name: review.guestName, // Normalize authorName/guestName to name
      reviewText: review.publicReview, // Normalize text/publicReview to reviewText
      canApprove: true // Hostaway reviews can be approved/rejected
    }));

    const normalizedGoogleReviews = googleData.data.map(review => ({
      ...review,
      source: 'Google',
      name: review.guestName, // Normalize authorName/guestName to name
      reviewText: review.publicReview, // Normalize text/publicReview to reviewText
      canApprove: false // Google reviews are read-only
    }));

    return [...normalizedHostawayReviews, ...normalizedGoogleReviews];
  };

  // Apply filters to reviews
  const filteredReviews = useMemo(() => {
    let filtered = [...reviews];

    // Filter by average rating
    if (filters.rating) {
      const ratingThreshold = parseFloat(filters.rating);
      filtered = filtered.filter(review => {
        const avgRating = Object.values(review.categoryRatings).reduce((sum, rating) => sum + rating, 0) / Object.values(review.categoryRatings).length;
        return avgRating >= ratingThreshold;
      });
    }

    // Filter by specific category
    if (filters.category && filters.categoryRating) {
      const categoryThreshold = parseFloat(filters.categoryRating);
      filtered = filtered.filter(review => {
        return review.categoryRatings[filters.category] >= categoryThreshold;
      });
    }

    // Filter by date
    if (filters.date) {
      const filterDate = new Date(filters.date);
      filtered = filtered.filter(review => {
        const reviewDate = new Date(review.submittedAt);
        return reviewDate >= filterDate;
      });
    }

    return filtered;
  }, [reviews, filters]);

  // Calculate bar chart data
  const chartData = useMemo(() => {
    const categories = ['cleanliness', 'communication', 'checkIn', 'accuracy', 'location', 'value'];
    const averages = categories.map(category => {
      const categoryRatings = filteredReviews.map(review => review.categoryRatings[category]);
      return categoryRatings.length > 0
        ? (categoryRatings.reduce((sum, rating) => sum + rating, 0) / categoryRatings.length).toFixed(1)
        : 0;
    });

    return {
      labels: categories.map(cat => cat.charAt(0).toUpperCase() + cat.slice(1)),
      datasets: [
        {
          label: 'Average Rating',
          data: averages,
          backgroundColor: [
            'rgba(0, 0, 0, 0.8)',        // Black
            'rgba(107, 114, 128, 0.8)',  // Gray
            'rgba(156, 163, 175, 0.8)',  // Light Gray
            'rgba(209, 213, 219, 0.8)',  // Lighter Gray
            'rgba(229, 231, 235, 0.8)',  // Very Light Gray
            'rgba(243, 244, 246, 0.8)'   // Lightest Gray
          ],
          borderColor: [
            'rgba(0, 0, 0, 1)',
            'rgba(107, 114, 128, 1)',
            'rgba(156, 163, 175, 1)',
            'rgba(209, 213, 219, 1)',
            'rgba(229, 231, 235, 1)',
            'rgba(243, 244, 246, 1)'
          ],
          borderWidth: 1,
          borderRadius: 0,
          borderSkipped: false
        }
      ]
    };
  }, [filteredReviews]);

  // Calculate monthly cleanliness data
  const monthlyCleanlinessData = useMemo(() => {
    // Group reviews by month
    const monthlyData = {};

    filteredReviews.forEach(review => {
      const date = new Date(review.submittedAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthName = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });

      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = {
          month: monthName,
          ratings: []
        };
      }

      monthlyData[monthKey].ratings.push(review.categoryRatings.cleanliness);
    });

    // Calculate averages and sort by month
    const sortedMonths = Object.keys(monthlyData).sort();
    const labels = sortedMonths.map(key => monthlyData[key].month);
    const averages = sortedMonths.map(key => {
      const ratings = monthlyData[key].ratings;
      return ratings.length > 0
        ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)
        : 0;
    });

    return {
      labels,
      datasets: [
        {
          label: 'Average Cleanliness Rating',
          data: averages,
          borderColor: 'rgba(0, 0, 0, 1)',
          backgroundColor: 'rgba(0, 0, 0, 0.05)',
          borderWidth: 2,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: 'rgba(0, 0, 0, 1)',
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointHoverBackgroundColor: 'rgba(0, 0, 0, 1)',
          pointHoverBorderColor: '#fff',
          pointHoverBorderWidth: 2
        }
      ]
    };
  }, [filteredReviews]);

  // Handle approval/rejection
  const handleApproval = async (reviewId, approved) => {
    try {
      const response = await fetch('http://localhost:8001/api/reviews/approve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reviewId, approved })
      });

      if (response.ok) {
        const result = await response.json();
        setSnackbar({
          open: true,
          message: `Review ${approved ? 'approved' : 'rejected'} successfully`,
          severity: 'success'
        });
        // Refresh reviews to get updated data
        fetchReviews();
      } else {
        const error = await response.json();
        setSnackbar({
          open: true,
          message: error.message || 'Failed to update approval status',
          severity: 'error'
        });
      }
    } catch (err) {
      setSnackbar({
        open: true,
        message: 'Network error occurred',
        severity: 'error'
      });
    }
  };

  // Handle filter changes
  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Clear all filters
  const clearFilters = () => {
    setFilters({
      rating: '',
      category: '',
      categoryRating: '',
      date: ''
    });
  };

  // Get approval status for a review
  const getApprovalStatus = (reviewId) => {
    // This would typically come from the API or state
    // For now, we'll simulate it
    return null; // null = pending, true = approved, false = rejected
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Alert severity="error" className="max-w-md">
          {error}
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-12">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-5xl font-light text-gray-900 tracking-tight mb-4">
                Reviews Dashboard
              </h1>
              <p className="text-xl text-gray-500 font-light">
                Manage and analyze property reviews
              </p>
            </div>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={fetchReviews}
              sx={{
                borderColor: '#000',
                color: '#000',
                fontWeight: 400,
                px: 4,
                py: 2,
                borderRadius: 0,
                textTransform: 'none',
                fontSize: '1rem',
                letterSpacing: '0.5px',
                borderWidth: '1px',
                '&:hover': {
                  backgroundColor: '#000',
                  color: '#fff',
                  borderColor: '#000',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 8px 25px rgba(0, 0, 0, 0.15)'
                },
                transition: 'all 0.3s ease'
              }}
            >
              Refresh Data
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16">
        {/* Filters Section */}
        <Card 
          className="mb-16 border-0"
          sx={{
            backgroundColor: 'white',
            boxShadow: 'none',
            border: '1px solid #E5E7EB'
          }}
        >
          <CardContent sx={{ p: 8 }}>
            <div className="flex items-center gap-6 mb-12">
              <FilterList className="text-gray-400" sx={{ fontSize: 28 }} />
              <Typography 
                variant="h4" 
                className="text-gray-900"
                sx={{ 
                  fontWeight: 300, 
                  fontSize: '2rem',
                  letterSpacing: '-0.025em'
                }}
              >
                Filter Reviews
              </Typography>
              <Button
                variant="text"
                size="large"
                onClick={clearFilters}
                className="ml-auto"
                sx={{
                  color: '#6B7280',
                  fontWeight: 400,
                  textTransform: 'none',
                  px: 4,
                  py: 2,
                  fontSize: '1rem',
                  letterSpacing: '0.5px',
                  '&:hover': {
                    backgroundColor: '#F9FAFB',
                    color: '#000'
                  }
                }}
              >
                Clear All Filters
              </Button>
            </div>

            <Grid container spacing={6}>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="Minimum Average Rating"
                  type="number"
                  value={filters.rating}
                  onChange={(e) => handleFilterChange('rating', e.target.value)}
                  inputProps={{ min: 1, max: 10, step: 0.1 }}
                  placeholder="e.g., 8.0"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 0,
                      border: '1px solid #E5E7EB',
                      '&:hover fieldset': {
                        borderColor: '#000'
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#000',
                        borderWidth: '1px'
                      }
                    },
                    '& .MuiInputLabel-root': {
                      fontSize: '1rem',
                      fontWeight: 400,
                      color: '#6B7280'
                    }
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <FormControl 
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 0,
                      border: '1px solid #E5E7EB',
                      '&:hover fieldset': {
                        borderColor: '#000'
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#000',
                        borderWidth: '1px'
                      }
                    },
                    '& .MuiInputLabel-root': {
                      fontSize: '1rem',
                      fontWeight: 400,
                      color: '#6B7280'
                    }
                  }}
                >
                  <InputLabel>Category</InputLabel>
                  <Select
                    value={filters.category}
                    onChange={(e) => handleFilterChange('category', e.target.value)}
                    label="Category"
                  >
                    <MenuItem value="">All Categories</MenuItem>
                    <MenuItem value="cleanliness">Cleanliness</MenuItem>
                    <MenuItem value="communication">Communication</MenuItem>
                    <MenuItem value="checkIn">Check-in</MenuItem>
                    <MenuItem value="accuracy">Accuracy</MenuItem>
                    <MenuItem value="location">Location</MenuItem>
                    <MenuItem value="value">Value</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="Category Rating"
                  type="number"
                  value={filters.categoryRating}
                  onChange={(e) => handleFilterChange('categoryRating', e.target.value)}
                  inputProps={{ min: 1, max: 10, step: 0.1 }}
                  placeholder="e.g., 8.0"
                  disabled={!filters.category}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 0,
                      border: '1px solid #E5E7EB',
                      '&:hover fieldset': {
                        borderColor: '#000'
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#000',
                        borderWidth: '1px'
                      }
                    },
                    '& .MuiInputLabel-root': {
                      fontSize: '1rem',
                      fontWeight: 400,
                      color: '#6B7280'
                    }
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="Date From"
                  type="date"
                  value={filters.date}
                  onChange={(e) => handleFilterChange('date', e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 0,
                      border: '1px solid #E5E7EB',
                      '&:hover fieldset': {
                        borderColor: '#000'
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#000',
                        borderWidth: '1px'
                      }
                    },
                    '& .MuiInputLabel-root': {
                      fontSize: '1rem',
                      fontWeight: 400,
                      color: '#6B7280'
                    }
                  }}
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Charts Section */}
        <Grid container spacing={8} className="mb-16">
          {/* Bar Chart */}
          <Grid item xs={12} lg={6}>
            <Card 
              sx={{
                backgroundColor: 'white',
                boxShadow: 'none',
                border: '1px solid #E5E7EB'
              }}
            >
              <CardContent sx={{ p: 8 }}>
                <Typography 
                  variant="h4" 
                  className="text-gray-900 mb-8"
                  sx={{ 
                    fontWeight: 300, 
                    fontSize: '2rem',
                    letterSpacing: '-0.025em'
                  }}
                >
                  Average Ratings by Category
                </Typography>
                <div className="h-96">
                  <Bar
                    data={chartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        title: {
                          display: false
                        },
                        legend: {
                          display: false
                        }
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          max: 10,
                          grid: {
                            color: '#F3F4F6',
                            drawBorder: false
                          },
                          ticks: {
                            color: '#6B7280',
                            font: {
                              size: 14,
                              weight: 300
                            }
                          }
                        },
                        x: {
                          grid: {
                            display: false
                          },
                          ticks: {
                            color: '#6B7280',
                            font: {
                              size: 14,
                              weight: 300
                            }
                          }
                        }
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          </Grid>

          {/* Line Chart */}
          <Grid item xs={12} lg={6}>
            <Card 
              sx={{
                backgroundColor: 'white',
                boxShadow: 'none',
                border: '1px solid #E5E7EB'
              }}
            >
              <CardContent sx={{ p: 8 }}>
                <Typography 
                  variant="h4" 
                  className="text-gray-900 mb-8"
                  sx={{ 
                    fontWeight: 300, 
                    fontSize: '2rem',
                    letterSpacing: '-0.025em'
                  }}
                >
                  Monthly Cleanliness Trends
                </Typography>
                <div className="h-96">
                  <Line
                    data={monthlyCleanlinessData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        title: {
                          display: false
                        },
                        legend: {
                          display: false
                        }
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          max: 10,
                          grid: {
                            color: '#F3F4F6',
                            drawBorder: false
                          },
                          ticks: {
                            color: '#6B7280',
                            font: {
                              size: 14,
                              weight: 300
                            }
                          }
                        },
                        x: {
                          grid: {
                            display: false
                          },
                          ticks: {
                            color: '#6B7280',
                            font: {
                              size: 14,
                              weight: 300
                            }
                          }
                        }
                      },
                      elements: {
                        point: {
                          hoverBackgroundColor: '#000'
                        }
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Reviews Table */}
        <Card 
          sx={{
            backgroundColor: 'white',
            boxShadow: 'none',
            border: '1px solid #E5E7EB'
          }}
        >
          <CardContent sx={{ p: 8 }}>
            <div className="flex justify-between items-center mb-8">
              <Typography 
                variant="h4" 
                className="text-gray-900"
                sx={{ 
                  fontWeight: 300, 
                  fontSize: '2rem',
                  letterSpacing: '-0.025em'
                }}
              >
                Reviews ({filteredReviews.length})
              </Typography>
            </div>

            <TableContainer 
              component={Paper} 
              sx={{ 
                boxShadow: 'none',
                border: '1px solid #E5E7EB'
              }}
            >
              <Table>
                <TableHead>
                  <TableRow sx={{ backgroundColor: '#F9FAFB' }}>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      ID
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Guest
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Source
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Property
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Review
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Categories
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Date
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Status
                    </TableCell>
                    <TableCell 
                      sx={{ 
                        fontWeight: 600, 
                        color: '#374151',
                        fontSize: '0.875rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                      }}
                    >
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredReviews.map((review) => (
                    <TableRow 
                      key={review.id} 
                      hover
                      sx={{
                        '&:hover': {
                          backgroundColor: '#F9FAFB'
                        }
                      }}
                    >
                      <TableCell sx={{ fontWeight: 500, color: '#374151' }}>
                        {review.id}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600, color: '#111827' }}>
                        {review.name}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={review.source}
                          color={review.source === 'Hostaway' ? 'primary' : 'secondary'}
                          size="small"
                          sx={{
                            fontWeight: 500,
                            fontSize: '0.75rem',
                            height: 24
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ color: '#6B7280' }}>
                        {review.listingName}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 200 }}>
                        <div 
                          className="truncate" 
                          title={review.reviewText}
                          style={{ 
                            color: '#4B5563',
                            fontSize: '0.875rem',
                            lineHeight: '1.25rem'
                          }}
                        >
                          {review.reviewText}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(review.categoryRatings).map(([category, rating]) => (
                            <Chip
                              key={category}
                              label={`${category}: ${rating}`}
                              size="small"
                              variant="outlined"
                              sx={{
                                fontSize: '0.75rem',
                                height: 24,
                                borderColor: '#E5E7EB',
                                color: '#6B7280',
                                '&:hover': {
                                  borderColor: '#3B82F6',
                                  color: '#3B82F6'
                                }
                              }}
                            />
                          ))}
                        </div>
                      </TableCell>
                      <TableCell sx={{ color: '#6B7280', fontSize: '0.875rem' }}>
                        {review.submittedAt}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={review.status === 'responded' ? 'Responded' : 'Pending'}
                          color={review.status === 'responded' ? 'success' : 'warning'}
                          size="small"
                          sx={{
                            fontWeight: 500,
                            fontSize: '0.75rem',
                            height: 24
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        {review.canApprove && review.status === 'pending_response' && (
                          <div className="flex gap-1">
                            <Tooltip title="Approve Review">
                              <IconButton
                                size="small"
                                onClick={() => handleApproval(review.id, true)}
                                sx={{
                                  color: '#10B981',
                                  '&:hover': {
                                    backgroundColor: '#ECFDF5',
                                    color: '#059669'
                                  }
                                }}
                              >
                                <CheckCircle />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Reject Review">
                              <IconButton
                                size="small"
                                onClick={() => handleApproval(review.id, false)}
                                sx={{
                                  color: '#EF4444',
                                  '&:hover': {
                                    backgroundColor: '#FEF2F2',
                                    color: '#DC2626'
                                  }
                                }}
                              >
                                <Cancel />
                              </IconButton>
                            </Tooltip>
                          </div>
                        )}
                        {!review.canApprove && (
                          <span className="text-gray-400 text-sm">Read-only</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      </div>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          className="w-full"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
};

export default Dashboard;
