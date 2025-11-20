import React from 'react';
import Chart from 'react-apexcharts';
import { useTheme } from '@mui/material/styles';
import { Card, CardContent, Typography, Box } from '@mui/material';

const LearningProgressChart = ({ data = [] }) => {
  const theme = useTheme();

  // Transform data for chart
  const chartData = data.length > 0 ? data : [
    { category: 'Errors Learned', value: 156 },
    { category: 'Prevention Rules', value: 89 },
    { category: 'Patterns Detected', value: 42 },
    { category: 'Auto-Resolved', value: 67 },
  ];

  const optionsdoughnutchart = {
    chart: {
      type: 'donut',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      foreColor: '#adb0bb',
      toolbar: {
        show: false,
      },
    },
    colors: [
      theme.palette.primary.main,
      theme.palette.success.main,
      theme.palette.warning.main,
      theme.palette.info.main,
    ],
    labels: chartData.map(d => d.category),
    dataLabels: {
      enabled: true,
      style: {
        fontSize: '14px',
        fontWeight: 600,
      },
    },
    legend: {
      show: true,
      position: 'bottom',
      labels: {
        colors: theme.palette.text.primary,
      },
    },
    plotOptions: {
      pie: {
        donut: {
          size: '70%',
          labels: {
            show: true,
            total: {
              show: true,
              showAlways: true,
              label: 'Total Learning',
              fontSize: '16px',
              fontWeight: 600,
              color: theme.palette.text.primary,
            },
            value: {
              show: true,
              fontSize: '24px',
              fontWeight: 700,
              color: theme.palette.primary.main,
            },
          },
        },
      },
    },
    tooltip: {
      theme: 'dark',
      fillSeriesColor: false,
    },
  };

  const seriesdoughnutchart = chartData.map(d => d.value);

  return (
    <Card sx={{ boxShadow: '0 9px 17.5px rgb(0,0,0,0.05)' }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5" fontWeight={600}>
            Learning Progress
          </Typography>
          <Typography variant="caption" color="text.secondary">
            All time
          </Typography>
        </Box>
        <Chart
          options={optionsdoughnutchart}
          series={seriesdoughnutchart}
          type="donut"
          height="350px"
        />
      </CardContent>
    </Card>
  );
};

export default LearningProgressChart;
