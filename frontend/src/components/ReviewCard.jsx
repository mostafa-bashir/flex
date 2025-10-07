import React from 'react';

const ReviewCard = ({ review }) => {
  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, index) => (
      <span
        key={index}
        className={`text-lg ${index < rating ? 'text-yellow-400' : 'text-gray-300'
          }`}
      >
        ★
      </span>
    ));
  };

  return (
    <div className="bg-white rounded-lg shadow hover:shadow-md transition-shadow">
      <div className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-2">
              <h3 className="text-lg font-semibold text-gray-900">
                {review.guestName}
              </h3>
              <div className="flex items-center">
                {renderStars(
                  Object.values(review.categoryRatings).length > 0
                    ? (
                      Object.values(review.categoryRatings).reduce((sum, rating) => sum + rating, 0) /
                      Object.values(review.categoryRatings).length
                    ) / 2
                    : 0
                )}
              </div>
              <span className="text-sm text-gray-500">
                {Object.values(review.categoryRatings).length > 0
                  ? (
                    Object.values(review.categoryRatings).reduce((sum, rating) => sum + rating, 0) /
                    Object.values(review.categoryRatings).length / 2
                  ).toFixed(2)
                  : 0}
                /5
              </span>
            </div>
            <p className="text-sm text-gray-600 mb-2">
              {review.listingName} • {review.submittedAt}
            </p>
            <p className="text-gray-800 mb-4">{review.publicReview}</p>

            {review.response && (
              <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
                <div className="flex">
                  <div className="ml-3">
                    <p className="text-sm text-blue-800">
                      <span className="font-medium">Host Response:</span> {review.response.text}
                    </p>
                    <p className="text-xs text-blue-600 mt-1">
                      {review.response.date}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewCard;
