import { Routes } from '@angular/router';
import { DashboardPage } from './pages/dashboard.page';
import {
  HeatmapPage,
  MarketInsightsPage,
  NewMarketsPage,
  ZipInsightsPage,
} from './pages/component-pages';

export const routes: Routes = [
  { path: '', component: DashboardPage, title: 'Heatmaps' },
  { path: 'components/heatmap', component: HeatmapPage, title: 'Performance by zip code card' },
  { path: 'components/new-markets', component: NewMarketsPage, title: 'New markets card' },
  { path: 'examples/zip-insights', component: ZipInsightsPage, title: 'Zip code insights (92867)' },
  {
    path: 'examples/county-market',
    component: MarketInsightsPage,
    title: 'County market (San Bernardino County)',
  },
  { path: '**', redirectTo: '' },
];
