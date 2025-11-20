import { Link } from "react-router-dom";
import { styled, Typography, Box } from "@mui/material";
import { IconBrain } from '@tabler/icons-react';

const LinkStyled = styled(Link)(() => ({
  height: "70px",
  width: "180px",
  overflow: "hidden",
  display: "block",
}));

const Logo = () => {
  return (
    <LinkStyled
      to="/"
      height={70}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        paddingLeft: "16px"
      }}
    >
      <IconBrain size={40} stroke={1.5} color="#5D87FF" />
      <Typography variant="h4" fontWeight={700} color="primary">
        ELS
      </Typography>
    </LinkStyled>
  );
};

export default Logo;
