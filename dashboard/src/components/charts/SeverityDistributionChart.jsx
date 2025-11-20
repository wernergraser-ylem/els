import React from 'react';
import Chart from 'react-apexcharts';
import { useTheme } from '@mui/material/styles';
import { Card, CardContent, Typography, Box } from '@mui/material';

const SeverityDistributionChart = ({ data = [] }) => {
  const theme = useTheme();

  // Transform data for chart
  const chartData = data.length > 0 ? data : [
    { severity: 'CRITICAL', count: 5 },
    { severity: 'HIGH', count: 12 },
    { severity: 'MEDIUM', count: 28 },
    { severity: 'LOW', count: 45 },
  ];

  const optionsbarchart = {
    chart: {
      type: 'bar',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      foreColor: '#adb0bb',
      toolbar: {
        show: true,
      },
      height: 300,
    },
    colors: [
      theme.palette.error.dark,
      theme.palette.error.main,
      theme.palette.warning.main,
      theme.palette.info.main,
    ],
    plotOptions: {
      bar: {
        borderRadius: 4,
        horizontal: true,
        distributed: true,
        barHeight: '60%',
        dataLabels: {
          position: 'top',
        },
      },
    },
    dataLabels: {
      enabled: true,
      offsetX: 30,
      style: {
        fontSize: '12px',
        colors: [theme.palette.text.primary],
      },
    },
    xaxis: {
      categories: chartData.map(d => d.severity),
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
    },
    grid: {
      borderColor: theme.palette.divider,
      strokeDashArray: 3,
    },
    legend: {
      show: false,
    },
    tooltip: {
      theme: 'dark',
      fillSeriesColor: false,
      y: {
        formatter: (val) => `${val} errors`,
      },
    },
  };

  const seriesbarchart = [
    {
      name: 'Error Count',
      data: chartData.map(d => d.count),
    },
  ];

  return (
    <Card sx={{ boxShadow: '0 9px 17.5px rgb(0,0,0,0.05)' }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5" fontWeight={600}>
            Error Severity Distribution
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Current snapshot
          </Typography>
        </Box>
        <Chart
          options={optionsbarchart}
          series={seriesbarchart}
          type="bar"
          height="300px"
        />
      </CardContent>
    </Card>
  );
};

export default SeverityDistributionChart;
