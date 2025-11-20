import React from 'react';
import { Box, Typography, Chip } from '@mui/material';
import { IconShieldCheck } from '@tabler/icons-react';

const Upgrade = () => {
    return (
        <Box
            display={'flex'}
            alignItems="center"
            flexDirection="column"
            gap={1}
            sx={{ my: 3, p: 2, bgcolor: 'success.light', borderRadius: '8px' }}
        >
            <IconShieldCheck size={32} stroke={1.5} color="#13DEB9" />
            <Typography variant="subtitle2" fontWeight={600} color="success.dark">
                Error Learning Active
            </Typography>
            <Chip label="Protected" size="small" color="success" />
        </Box>
    );
};

export default Upgrade;
