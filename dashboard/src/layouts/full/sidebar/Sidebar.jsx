import { useMediaQuery, Box, Drawer } from '@mui/material';
import SidebarItems from './SidebarItems';
import Scrollbar from "../../../components/custom-scroll/Scrollbar";
import Logo from '../shared/logo/Logo';
import Upgrade from './Upgrade';

const Sidebar = (props) => {
  const lgUp = useMediaQuery((theme) => theme.breakpoints.up("lg"));
  const sidebarWidth = '270px';

  if (lgUp) {
    return (
      <Box
        sx={{
          width: sidebarWidth,
          flexShrink: 0,
        }}
      >
        <Drawer
          anchor="left"
          open={props.isSidebarOpen}
          variant="permanent"
          PaperProps={{
            sx: {
              width: sidebarWidth,
              boxSizing: 'border-box',
              top: '72px',
            },
          }}
        >
          <Box sx={{ height: "calc(100% - 73px)" }}>
            <Scrollbar sx={{ height: "100%" }}>
              <Box>
                <SidebarItems />
                <Upgrade />
              </Box>
            </Scrollbar>
          </Box>
        </Drawer>
      </Box>
    );
  }

  return (
    <Drawer
      anchor="left"
      open={props.isMobileSidebarOpen}
      onClose={props.onSidebarClose}
      variant="temporary"
      PaperProps={{
        sx: {
          width: sidebarWidth,
          boxShadow: (theme) => theme.shadows[8],
        },
      }}
    >
      <Box sx={{ p: 2 }}>
        <Logo />
      </Box>
      <Scrollbar sx={{ height: "calc(100% - 170px)" }}>
        <SidebarItems />
      </Scrollbar>
      <Upgrade />
    </Drawer>
  );
};

export default Sidebar;
