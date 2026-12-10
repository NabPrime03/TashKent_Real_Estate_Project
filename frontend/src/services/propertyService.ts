import {
  BuyerRequestItem,
  CreateBuyerRequestPayload,
  DocAccessResponse,
  EnrichedLayout,
  EnrichedPlot,
  Layout,
  MyDocAccessItem,
  Plot,
  Project,
  PublicExploreProject,
} from '@/types';
import { apiRequest, PaginatedResponse, unwrapList } from './api';

async function fetchAllPages<T>(initialPath: string): Promise<T[]> {
  const all: T[] = [];
  let nextPath: string | null = initialPath;
  const seen = new Set<string>();

  while (nextPath && !seen.has(nextPath)) {
    seen.add(nextPath);
    const res: T[] | PaginatedResponse<T> = await apiRequest<
      T[] | PaginatedResponse<T>
    >(nextPath);
    if (Array.isArray(res)) {
      return res;
    }
    if (res && Array.isArray(res.results)) {
      all.push(...res.results);
    }
    if (res && res.next) {
      const idx = res.next.indexOf('/api/');
      nextPath =
        idx >= 0
          ? res.next.slice(idx + 4)
          : res.next.startsWith('/')
            ? res.next
            : null;
    } else {
      nextPath = null;
    }
  }
  return all;
}

export const propertyService = {
  async getPublicExplore(): Promise<PublicExploreProject[]> {
    return apiRequest<PublicExploreProject[]>(
      '/properties/projects/public-explore/',
      { skipAuth: true }
    );
  },

  async getProjects(): Promise<Project[]> {
    return fetchAllPages<Project>('/properties/projects/');
  },

  async getLayouts(): Promise<Layout[]> {
    return fetchAllPages<Layout>('/properties/layouts/');
  },

  async getPlots(search?: string): Promise<Plot[]> {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return fetchAllPages<Plot>(`/properties/plots/${query}`);
  },

  async getEnrichedPlots(search?: string): Promise<EnrichedPlot[]> {
    const [plots, layouts, projects] = await Promise.all([
      propertyService.getPlots(search),
      propertyService.getLayouts(),
      propertyService.getProjects(),
    ]);

    const layoutMap = new Map(layouts.map((l) => [l.id, l]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));

    return plots.map((plot) => {
      const layout_obj = layoutMap.get(plot.layout);
      const project_obj = layout_obj
        ? projectMap.get(layout_obj.project)
        : undefined;
      return { ...plot, layout_obj, project_obj };
    });
  },

  async getEnrichedPlotById(id: string | number): Promise<EnrichedPlot> {
    const [plot, layouts, projects] = await Promise.all([
      apiRequest<Plot>(`/properties/plots/${id}/`),
      propertyService.getLayouts(),
      propertyService.getProjects(),
    ]);

    const layout_obj = layouts.find((l) => l.id === plot.layout);
    const project_obj = layout_obj
      ? projects.find((p) => p.id === layout_obj.project)
      : undefined;

    return { ...plot, layout_obj, project_obj };
  },

  async getEnrichedLayouts(): Promise<EnrichedLayout[]> {
    const [layouts, projects, rawPlots] = await Promise.all([
      propertyService.getLayouts(),
      propertyService.getProjects(),
      propertyService.getPlots(),
    ]);

    const layoutMap = new Map(layouts.map((l) => [l.id, l]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    const plots: EnrichedPlot[] = rawPlots.map((plot) => {
      const layout_obj = layoutMap.get(plot.layout);
      const project_obj = layout_obj
        ? projectMap.get(layout_obj.project)
        : undefined;
      return { ...plot, layout_obj, project_obj };
    });

    return layouts.map((layout) => {
      const project_obj = projectMap.get(layout.project);
      const layoutPlots = plots.filter((pl) => pl.layout === layout.id);
      const available_plots_count = layoutPlots.filter(
        (pl) =>
          (pl.status === 'available' || pl.status === 'reserved') &&
          pl.available_fraction_units > 0
      ).length;
      const cover_image =
        layout.layout_image ||
        layoutPlots.find((pl) => Boolean(pl.image))?.image ||
        layoutPlots.find((pl) => (pl.tour_photos?.length || 0) > 0)
          ?.tour_photos?.[0]?.image ||
        null;

      return {
        ...layout,
        project_obj,
        plots: layoutPlots,
        available_plots_count,
        cover_image,
      };
    });
  },

  async getEnrichedLayoutById(
    id: string | number
  ): Promise<EnrichedLayout | null> {
    const all = await propertyService.getEnrichedLayouts();
    return all.find((l) => String(l.id) === String(id)) ?? null;
  },

  async checkLandDocAccess(projectId: number): Promise<DocAccessResponse> {
    return apiRequest<DocAccessResponse>(
      `/properties/projects/${projectId}/doc-access/`
    );
  },

  async requestLandDocAccess(
    projectId: number,
    payload?: {
      full_name?: string;
      phone?: string;
      email?: string;
      city?: string;
      purpose?: string;
    }
  ): Promise<DocAccessResponse> {
    return apiRequest<DocAccessResponse>(
      `/properties/projects/${projectId}/doc-access/`,
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    );
  },

  async getMyDocAccess(): Promise<MyDocAccessItem[]> {
    return apiRequest<MyDocAccessItem[]>('/properties/projects/my-doc-access/');
  },

  async getMyBuyerRequests(): Promise<BuyerRequestItem[]> {
    const res = await apiRequest<
      BuyerRequestItem[] | PaginatedResponse<BuyerRequestItem>
    >('/properties/buyer-requests/');
    return unwrapList(res);
  },

  async createBuyerRequest(
    payload: CreateBuyerRequestPayload
  ): Promise<BuyerRequestItem> {
    return apiRequest<BuyerRequestItem>('/properties/buyer-requests/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async cancelBuyerRequest(id: number): Promise<BuyerRequestItem> {
    return apiRequest<BuyerRequestItem>(
      `/properties/buyer-requests/${id}/cancel/`,
      { method: 'POST' }
    );
  },

  async resendBuyerRequest(id: number): Promise<BuyerRequestItem> {
    return apiRequest<BuyerRequestItem>(
      `/properties/buyer-requests/${id}/resend/`,
      { method: 'POST' }
    );
  },

  async acknowledgeBuyerRequest(id: number): Promise<BuyerRequestItem> {
    return apiRequest<BuyerRequestItem>(
      `/properties/buyer-requests/${id}/acknowledge/`,
      { method: 'POST' }
    );
  },

  async deleteBuyerRequest(id: number): Promise<void> {
    await apiRequest(`/properties/buyer-requests/${id}/`, {
      method: 'DELETE',
    });
  },
};

