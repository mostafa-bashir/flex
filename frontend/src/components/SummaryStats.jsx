import React from 'react';

const SummaryStats = ({ summary }) => {
  if (!summary) return null;

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Summary</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="text-center">
          <div className="text-3xl font-bold text-blue-600">{summary.averageRating}</div>
          <div className="text-sm text-gray-600">Average Rating</div>
        </div>
        <div className="text-center">
          <div className="text-3xl font-bold text-green-600">{summary.totalReviews}</div>
          <div className="text-sm text-gray-600">Total Reviews</div>
        </div>
        <div className="text-center">
          <div className="text-3xl font-bold text-yellow-600">
            {summary.ratingDistribution[5] || 0}
          </div>
          <div className="text-sm text-gray-600">5-Star Reviews</div>
        </div>
      </div>
    </div>
  );
};

export default SummaryStats;
