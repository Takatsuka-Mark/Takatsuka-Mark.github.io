// import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView/HomeView.vue'
import ExperimentalView from '../views/ExperimentalView/ExperimentalView.vue'
import ExperimentalViewV3 from '../views/ExperimentalViewV3/ExperimentalViewV3.vue'
import ExperimentalViewV4 from '../views/ExperimentalViewV4/ExperimentalViewV4.vue'
import ExperimentalViewV5 from '../views/ExperimentalViewV5/ExperimentalViewV5.vue'
import Error404View from '../views/Error404View/Error404View.vue'



export const routes = [
  {
    path: '/',
    name: 'Home',
    component: HomeView
  },
  {
    path: '/experimental',
    name: 'Experimental',
    component: ExperimentalView,
    meta: {
      fullScreen: true
    }
  },
  {
    path: '/experimental-v3',
    name: 'ExperimentalV3',
    component: ExperimentalViewV3,
    meta: {
      fullScreen: true
    }
  },
  {
    path: '/experimental-v4',
    name: 'ExperimentalV4',
    component: ExperimentalViewV4,
    meta: {
      fullScreen: true
    }
  },
  {
    path: '/experimental-v5',
    name: 'ExperimentalV5',
    component: ExperimentalViewV5,
    meta: {
      fullScreen: true
    }
  },
  {
    // TODO determine if we should redirect here
    path: '/:catchAll(.*)',
    name: 'Error',
    component: Error404View
  }
]

// router creation handled by vite-ssg
