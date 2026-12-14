import DefaultTheme from 'vitepress/theme';
import { h } from 'vue';
import Breadcrumbs from './components/Breadcrumbs.vue';
import ScreenshotPlaceholder from './components/ScreenshotPlaceholder.vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      'doc-before': () => h(Breadcrumbs),
    });
  },
  enhanceApp({ app }) {
    app.component('ScreenshotPlaceholder', ScreenshotPlaceholder);
  },
};
