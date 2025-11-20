import { uniqueId } from 'lodash';
import {
  IconAlertTriangle,
  IconBrain,
  IconUsers
} from '@tabler/icons-react';

const Menuitems = [
  {
    navlabel: true,
    subheader: 'Dashboards',
  },
  {
    id: uniqueId(),
    title: 'Error Detection',
    icon: IconAlertTriangle,
    href: '/dashboard',
  },
  {
    id: uniqueId(),
    title: 'Claude Learning',
    icon: IconBrain,
    href: '/learning',
  },
  {
    navlabel: true,
    subheader: 'Administration',
  },
  {
    id: uniqueId(),
    title: 'User Management',
    icon: IconUsers,
    href: '/users',
  },
];

export default Menuitems;
