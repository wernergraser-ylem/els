import React from 'react';
import {
  Box,
  AppBar,
  Toolbar,
  styled,
  Stack,
  IconButton,
  Badge,
  Typography
} from '@mui/material';
import PropTypes from 'prop-types';
import Profile from './Profile';
import Logo from '../shared/logo/Logo';
import { IconBellRinging, IconMenu } from '@tabler/icons-react';

const AppBarStyled = styled(AppBar)(({ theme }) => ({
  boxShadow: 'none',
  background: theme.palette.background.paper,
  justifyContent: 'center',
  backdropFilter: 'blur(4px)',
  borderBottom: '1px solid',
  borderColor: theme.palette.divider,
  [theme.breakpoints.up('lg')]: {
    minHeight: '72px',
  },
}));

const ToolbarStyled = styled(Toolbar)(({ theme }) => ({
  width: '100%',
  color: theme.palette.text.secondary,
}));

const Header = (props) => {
  return (
    <AppBarStyled position='sticky' color='default'>
      <ToolbarStyled>
        <Box sx={{ display: { lg: 'none', xs: 'flex' } }}>
          <Logo />
        </Box>

        <IconButton
          color='inherit'
          aria-label='menu'
          onClick={props.toggleMobileSidebar}
          sx={{
            display: {
              lg: 'none',
              xs: 'inline',
            },
          }}>
          <IconMenu width='20' height='20' />
        </IconButton>

        <Box sx={{ display: { lg: 'block', xs: 'none' }, ml: 2 }}>
          <Typography variant="h6" color="text.primary" fontWeight={600}>
            Error Learning System
          </Typography>
        </Box>

        <Box flexGrow={1} />

        <Stack spacing={1} direction='row' alignItems='center'>
          <IconButton
            size="large"
            aria-label='notifications'
            color='inherit'
          >
            <Badge badgeContent={0} color='primary'>
              <IconBellRinging size='21' stroke='1.5' />
            </Badge>
          </IconButton>
          <Profile />
        </Stack>
      </ToolbarStyled>
    </AppBarStyled>
  );
};

Header.propTypes = {
  toggleMobileSidebar: PropTypes.func,
};

export default Header;
