import React from 'react';
import Chart from 'react-apexcharts';
import { useTheme } from '@mui/material/styles';
import { Card, CardContent, Typography, Box } from '@mui/material';

const ErrorRateChart = ({ data = [] }) => {
  const theme = useTheme();

  // Transform data for chart - use current server time
  const generateSampleData = () => {
    const today = new Date();
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      data.push({
        timestamp: date.toISOString().split('T')[0],
        count: Math.floor(Math.random() * 15) + 3
      });
    }
    return data;
  };

  const chartData = data.length > 0 ? data : generateSampleData();

  const optionscolumnchart = {
    chart: {
      type: 'area',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      foreColor: '#adb0bb',
      toolbar: {
        show: true,
      },
      height: 300,
    },
    colors: [theme.palette.error.main],
    dataLabels: {
      enabled: false,
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.4,
        opacityTo: 0.1,
        stops: [0, 90, 100],
      },
    },
    stroke: {
      curve: 'smooth',
      width: 2,
    },
    xaxis: {
      categories: chartData.map(d => {
        const date = new Date(d.timestamp);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }),
      labels: {
        style: {
          colors: theme.palette.text.secondary,
        },
      },
    },
    yaxis: {
      labels: {
        style: {
          colors: theme.palette.text.secondary,
        },
      },
      title: {
        text: 'Error Count',
        style: {
          color: theme.palette.text.secondary,
        },
      },
    },
    grid: {
      borderColor: theme.palette.divider,
      strokeDashArray: 3,
    },
    tooltip: {
      theme: 'dark',
      fillSeriesColor: false,
    },
  };

  const seriescolumnchart = [
    {
      name: 'Errors Detected',
      data: chartData.map(d => d.count),
    },
  ];

  return (
    <Card sx={{ boxShadow: '0 9px 17.5px rgb(0,0,0,0.05)' }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5" fontWeight={600}>
            Error Detection Trend
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Last 7 days
          </Typography>
        </Box>
        <Chart
          options={optionscolumnchart}
          series={seriescolumnchart}
          type="area"
          height="300px"
        />
      </CardContent>
    </Card>
  );
};

export default ErrorRateChart;
