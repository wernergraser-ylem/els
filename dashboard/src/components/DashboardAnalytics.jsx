import React from 'react';
import { Grid } from '@mui/material';
import ErrorRateChart from './charts/ErrorRateChart';
import SeverityDistributionChart from './charts/SeverityDistributionChart';
import LearningProgressChart from './charts/LearningProgressChart';

const DashboardAnalytics = ({ dashboardData, showLearningChart = false }) => {
  // Transform dashboard data for charts
  const errorRateData = dashboardData?.timeSeries || [];
  const severityData = dashboardData?.severityBreakdown || [];

  return (
    <div style={{ padding: '16px 0' }}>
      <Grid container spacing={3}>
        <Grid item xs={12} lg={showLearningChart ? 6 : 8}>
          <ErrorRateChart data={errorRateData} />
        </Grid>
        <Grid item xs={12} lg={showLearningChart ? 6 : 4}>
          <SeverityDistributionChart data={severityData} />
        </Grid>
        {showLearningChart && (
          <Grid item xs={12}>
            <LearningProgressChart data={dashboardData?.learningStats || []} />
          </Grid>
        )}
      </Grid>
    </div>
  );
};

export default DashboardAnalytics;
