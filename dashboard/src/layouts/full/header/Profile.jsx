import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Box,
  Menu,
  Button,
  IconButton,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Typography,
  Divider
} from '@mui/material';
import { IconUser, IconLogout, IconSettings } from '@tabler/icons-react';

const Profile = () => {
  const navigate = useNavigate();
  const [anchorEl2, setAnchorEl2] = useState(null);

  const handleClick2 = (event) => {
    setAnchorEl2(event.currentTarget);
  };

  const handleClose2 = () => {
    setAnchorEl2(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('els_token');
    localStorage.removeItem('els_user');
    navigate('/login');
  };

  const user = JSON.parse(localStorage.getItem('els_user') || '{"email":"admin@els.local"}');

  return (
    <Box>
      <IconButton
        size="large"
        aria-label="User menu"
        color="inherit"
        aria-controls="msgs-menu"
        aria-haspopup="true"
        sx={{
          ...(typeof anchorEl2 === 'object' && {
            color: 'primary.main',
          }),
        }}
        onClick={handleClick2}
      >
        <Avatar
          sx={{
            width: 35,
            height: 35,
            bgcolor: 'primary.main'
          }}
        >
          {user.email?.[0]?.toUpperCase() || 'A'}
        </Avatar>
      </IconButton>

      <Menu
        id="msgs-menu"
        anchorEl={anchorEl2}
        keepMounted
        open={Boolean(anchorEl2)}
        onClose={handleClose2}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        sx={{
          '& .MuiMenu-paper': {
            width: '200px',
          },
        }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="subtitle2" fontWeight={600}>
            {user.email}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Admin
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={() => { handleClose2(); navigate('/users'); }}>
          <Box display='flex' alignItems='center' gap={1}>
            <ListItemIcon>
              <IconUser width={20} />
            </ListItemIcon>
            <ListItemText>
              <Typography variant='body2' color='textPrimary'>User Management</Typography>
            </ListItemText>
          </Box>
        </MenuItem>
        <MenuItem onClick={() => { handleClose2(); navigate('/dashboard'); }}>
          <Box display='flex' alignItems='center' gap={1}>
            <ListItemIcon>
              <IconSettings width={20} />
            </ListItemIcon>
            <ListItemText>
              <Typography variant='body2' color='textPrimary'>Dashboard</Typography>
            </ListItemText>
          </Box>
        </MenuItem>
        <Divider />
        <Box sx={{ px: 2, py: 1 }}>
          <Button
            onClick={handleLogout}
            variant="outlined"
            color="primary"
            fullWidth
            startIcon={<IconLogout size={16} />}
          >
            Logout
          </Button>
        </Box>
      </Menu>
    </Box>
  );
};

export default Profile;
