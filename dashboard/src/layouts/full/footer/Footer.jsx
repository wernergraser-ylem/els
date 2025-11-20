import React from 'react';
import { Box, Typography } from '@mui/material';

const Footer = () => {
  return (
    <Box sx={{ p: 3, textAlign: 'center' }}>
      <Typography variant="body2" color="text.secondary">
        © 2025 ELS Dashboard - Error Learning System
      </Typography>
    </Box>
  );
};

export default Footer;
