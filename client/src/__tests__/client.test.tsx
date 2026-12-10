import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockApiRequest = vi.fn();
const mockUploadItemImage = vi.fn();

vi.mock('../lib/api', () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
  uploadItemImage: (...args: unknown[]) => mockUploadItemImage(...args),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'alex@example.com' },
    session: { access_token: 'tok-1' },
    profile: {
      id: 'user-1',
      full_name: 'Alex Rivera',
      email: 'alex@example.com',
      avatar_url: null,
      is_admin: true,
    },
    loading: false,
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    refreshProfile: vi.fn(),
  }),
}));

// Stub Leaflet map picker in JSDOM so unit tests run fast without canvas/tile network I/O
vi.mock('../components/LocationPinPicker', () => ({
  LocationPinPicker: ({
    onLocationSelect,
  }: {
    onLocationSelect: (c: { latitude: number; longitude: number; suggestedAddress?: string }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onLocationSelect({
          latitude: 37.7749,
          longitude: -122.4194,
          suggestedAddress: 'Central Library',
        })
      }
    >
      Mock Drop Map Pin
    </button>
  ),
}));

import { resetNotificationsCache } from '../hooks/useNotifications';
import { AdminPage } from '../pages/AdminPage';
import { BrowseItemsPage } from '../pages/BrowseItemsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ReportItemPage } from '../pages/ReportItemPage';

beforeEach(() => {
  mockApiRequest.mockReset();
  mockUploadItemImage.mockReset();
  resetNotificationsCache();
  URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
});

describe('DashboardPage', () => {
  it('renders KPI stats, recent activity, notifications, and agent logs', async () => {
    mockApiRequest.mockImplementation((path: string) => {
      if (path === '/api/dashboard') {
        return Promise.resolve({
          stats: {
            total_lost: 2,
            total_found: 1,
            potential_matches: 3,
            recovered_items: 1,
          },
          recent_items: [
            {
              id: 'item-1',
              tracking_code: 'LST-1001',
              user_id: 'user-1',
              type: 'lost',
              item_name: 'Sony Headphones',
              category: 'Electronics',
              description: 'Black over-ear headphones',
              color: 'Black',
              brand: 'Sony',
              location: 'Library',
              event_date: '2026-12-10',
              approximate_time: null,
              image_url: null,
              status: 'matched',
              ai_analysis: null,
              ai_analyzed_at: null,
              created_at: '2026-12-10T10:00:00Z',
            },
          ],
          notifications: [
            {
              id: 'n-1',
              user_id: 'user-1',
              type: 'match_found',
              title: 'Potential Match Found',
              message: '92% confidence match detected.',
              related_item_id: 'item-1',
              related_match_id: 'm-1',
              is_read: false,
              created_at: '2026-12-10T10:05:00Z',
            },
          ],
          agent_logs: [
            {
              id: 'log-1',
              item_id: 'item-1',
              match_id: null,
              agent_name: 'ItemDetectiveAgent',
              stage: 'image_and_attribute_extraction',
              status: 'completed',
              summary: 'Identified Sony Headphones with 4 visual features.',
              duration_ms: 420,
              created_at: '2026-12-10T10:00:01Z',
            },
          ],
        });
      }
      return Promise.resolve({ notifications: [] });
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Sony Headphones')).toBeInTheDocument();
    expect(screen.getByText('Potential Match Found')).toBeInTheDocument();
    expect(screen.getByText('ItemDetectiveAgent')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('renders error alert when dashboard API fails', async () => {
    mockApiRequest.mockImplementation((path: string) => {
      if (path === '/api/dashboard') {
        return Promise.reject(new Error('Database unavailable'));
      }
      return Promise.resolve({ notifications: [] });
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
  });
});

describe('ReportItemPage Validation & Submission', () => {
  it('validates missing image upload on Lost item submission', async () => {
    mockApiRequest.mockResolvedValue({ notifications: [] });

    render(
      <MemoryRouter>
        <ReportItemPage mode="lost" />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Item Name/i), { target: { value: 'Blue Backpack' } });
    fireEvent.change(screen.getByLabelText(/Color/i), { target: { value: 'Navy Blue' } });
    fireEvent.change(screen.getByLabelText(/Last Seen Location/i), { target: { value: 'Campus Cafe' } });
    fireEvent.change(screen.getByLabelText(/Public Description/i), {
      target: { value: 'Lost my navy blue backpack with a laptop sleeve.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Lost Report/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please upload an image of the item so Item Detective AI can inspect it.'
    );
  });

  it('validates short private details on Found item submission and submits cleanly with map pin', async () => {
    mockApiRequest.mockImplementation((path: string) => {
      if (path === '/api/items') {
        return Promise.resolve({
          item: {
            id: 'item-new',
            tracking_code: 'FND-9988AA',
          },
          aiPipeline: null,
          aiWarning: null,
        });
      }
      return Promise.resolve({ notifications: [] });
    });
    mockUploadItemImage.mockResolvedValue({
      publicUrl: 'https://example.com/item.jpg',
      path: 'user-1/item.jpg',
    });

    const { container } = render(
      <MemoryRouter>
        <ReportItemPage mode="found" />
      </MemoryRouter>
    );

    const fileInput = container.querySelector('#report-image-upload') as HTMLInputElement;
    const file = new File(['img'], 'wallet.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.change(screen.getByLabelText(/Item Name/i), { target: { value: 'Leather Wallet' } });
    fireEvent.change(screen.getByLabelText(/Color/i), { target: { value: 'Brown' } });
    fireEvent.click(screen.getByRole('button', { name: /Mock Drop Map Pin/i }));
    fireEvent.change(screen.getByLabelText(/Public Description/i), {
      target: { value: 'Found a brown leather wallet near the front desk.' },
    });
    fireEvent.change(screen.getByLabelText(/Private Identifying Details/i), {
      target: { value: 'abc' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Found Report/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please enter private identifying details for ownership verification.'
    );

    fireEvent.change(screen.getByLabelText(/Private Identifying Details/i), {
      target: { value: 'Contains a yellow library sticker inside the zipper pocket.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Found Report/i }));

    expect(await screen.findByText('FND-9988AA')).toBeInTheDocument();
  });
});

describe('BrowseItemsPage Filtering & Empty/Error States', () => {
  it('filters items and displays empty state when no items match', async () => {
    mockApiRequest.mockImplementation((path: string) => {
      if (path.startsWith('/api/items')) {
        if (path.includes('type=lost')) {
          return Promise.resolve({ items: [] });
        }
        return Promise.resolve({
          items: [
            {
              id: 'item-1',
              tracking_code: 'FND-2222',
              user_id: 'user-2',
              type: 'found',
              item_name: 'Silver Keys',
              category: 'Keys',
              description: 'Set of 3 silver keys with blue tag',
              color: 'Silver',
              brand: null,
              location: 'Science Hall',
              event_date: '2026-12-10',
              approximate_time: null,
              image_url: null,
              status: 'open',
              ai_analysis: null,
              ai_analyzed_at: null,
              created_at: '2026-12-10T09:00:00Z',
            },
          ],
        });
      }
      return Promise.resolve({ notifications: [] });
    });

    render(
      <MemoryRouter>
        <BrowseItemsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Silver Keys')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^lost$/i }));
    expect(await screen.findByText('No matching items found')).toBeInTheDocument();
  });
});

describe('AdminPage Moderation Controls', () => {
  it('filters flagged posts and deletes an item with two-step confirmation', async () => {
    mockApiRequest.mockImplementation((path: string, opts?: { method?: string }) => {
      if (path.startsWith('/api/admin/items') && opts?.method === 'DELETE') {
        return Promise.resolve({ deleted: true, id: 'spam-1' });
      }
      if (path.startsWith('/api/admin/items')) {
        return Promise.resolve({
          items: [
            {
              id: 'spam-1',
              tracking_code: 'LST-SPAM01',
              user_id: 'user-9',
              type: 'lost',
              item_name: 'Suspicious Spam Post',
              category: 'Other',
              description: 'Click link for free prizes',
              color: 'Red',
              brand: null,
              location: 'Unknown',
              event_date: '2026-12-10',
              approximate_time: null,
              image_url: null,
              status: 'open',
              ai_analysis: null,
              ai_analyzed_at: null,
              created_at: '2026-12-10T11:00:00Z',
              reporter: { id: 'user-9', full_name: 'Spammer', email: 'spam@example.com' },
              verification_flags: {
                has_private_details: false,
                ai_analyzed: false,
                match_count: 0,
                verification_status: null,
                latest_ai_score: null,
                flags: ['No Photo', 'Pending AI Analysis'],
              },
            },
          ],
        });
      }
      return Promise.resolve({ notifications: [] });
    });

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Suspicious Spam Post')).toBeInTheDocument();
    expect(screen.getAllByText('No Photo')).toHaveLength(2);
    expect(screen.getByText('Pending AI Analysis')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Remove Post/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Remove/i }));

    await waitFor(() => {
      expect(screen.queryByText('Suspicious Spam Post')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('status')).toHaveTextContent('LST-SPAM01');
  });
});
