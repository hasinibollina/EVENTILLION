
/**
 * Eventilion API Client
 * Reads the backend URL from import.meta.env.VITE_API_URL.
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

function getStoredToken() {
  try {
    const raw = localStorage.getItem('eventilion_user');
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    return parsed?.token || parsed?.access_token || null;
  } catch {
    return null;
  }
}

async function request(endpoint, options = {}) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${path}`;

  const headers = {
    ...options.headers,
  };

  // Set JSON content type unless the request is uploading FormData.
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (!isFormData && !headers['Content-Type'] && !headers['content-type']) {
    headers['Content-Type'] = 'application/json';
  }

  // Attach the saved login token when available.
  const token = getStoredToken();

  if (token && !headers['Authorization'] && !headers['authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  // Convert JavaScript objects into JSON exactly once.
  if (
    config.body &&
    typeof config.body === 'object' &&
    !isFormData
  ) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(url, config);

    let data = null;
    const contentType = response.headers.get('content-type');

    if (response.status !== 204) {
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();

        if (text) {
          try {
            data = JSON.parse(text);
          } catch {
            data = { detail: text };
          }
        }
      }
    }

    // Clear an expired login token and redirect to login.
    if (
      response.status === 401 &&
      token &&
      !endpoint.startsWith('/api/auth/')
    ) {
      try {
        localStorage.removeItem('eventilion_user');
      } catch {
        // Storage may be unavailable.
      }

      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/login')
      ) {
        window.location.assign('/login?expired=1');
      }
    }

    if (!response.ok) {
      let errorMessage = data?.detail ?? data?.message;

      if (Array.isArray(errorMessage)) {
        errorMessage = errorMessage
          .map((item) =>
            item?.loc
              ? `${item.loc.slice(1).join('.')}: ${item.msg}`
              : item?.msg || JSON.stringify(item)
          )
          .join('; ');
      } else if (
        errorMessage &&
        typeof errorMessage === 'object'
      ) {
        errorMessage = JSON.stringify(errorMessage);
      }

      errorMessage =
        errorMessage || `Request failed with status ${response.status}`;

      const error = new Error(errorMessage);
      error.status = response.status;
      error.data = data;

      throw error;
    }

    return data;
  } catch (err) {
    if (err.status !== undefined) {
      throw err;
    }

    const networkError = new Error(
      `Cannot connect to backend server at ${API_BASE_URL}.`
    );
    networkError.original = err;

    throw networkError;
  }
}

// --------------------------------------------------
// Venues API
// Backend: /api/venues
// --------------------------------------------------

export const venuesApi = {
  getAll: async () => {
    const venues = await request('/api/venues/');

    return (venues || []).map((venue) => ({
      ...venue,
      hours: venue.hours || [],
    }));
  },

  getById: async (id) => {
    const [venue, hours] = await Promise.all([
      request(`/api/venues/${id}`),
      request(`/api/venue-hours?venue_id=${id}`),
    ]);

    return {
      ...venue,
      hours: hours || [],
    };
  },

  create: async (venueData) => {
    const result = await request('/api/venues/', {
      method: 'POST',
      body: venueData,
    });

    return result?.venue ?? result;
  },

  update: async (id, venueData) => {
    const result = await request(`/api/venues/${id}`, {
      method: 'PUT',
      body: venueData,
    });

    return result?.venue ?? result;
  },

  delete: (id) =>
    request(`/api/venues/${id}`, {
      method: 'DELETE',
    }),

  // Update existing operating-hour rows or insert missing rows.
  updateHours: async (id, hoursArray) => {
    const existing = await request(
      `/api/venue-hours?venue_id=${id}`
    );

    const byDay = {};

    (existing || []).forEach((hour) => {
      byDay[Number(hour.day_of_week)] = hour;
    });

    for (const hour of hoursArray) {
      const body = {
        day_of_week: Number(hour.day_of_week),
        open_time: hour.is_closed ? null : hour.open_time,
        close_time: hour.is_closed ? null : hour.close_time,
        is_closed: Boolean(hour.is_closed),
      };

      const current = byDay[body.day_of_week];

      if (current) {
        await request(
          `/api/venues/operating-hours/${current.hours_id}`,
          {
            method: 'PUT',
            body,
          }
        );
      } else {
        await request(`/api/venues/${id}/operating-hours`, {
          method: 'POST',
          body,
        });
      }
    }
  },
};

// --------------------------------------------------
// Categories API
// --------------------------------------------------

export const categoriesApi = {
  getAll: () => request('/api/categories'),
};

// --------------------------------------------------
// Services API
// --------------------------------------------------

export const servicesApi = {
  getAll: () => request('/api/services'),
};

// --------------------------------------------------
// Authentication API
// --------------------------------------------------

export const authApi = {
  login: ({ email, password }) =>
    request('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  register: ({ full_name, email, password }) =>
    request('/api/auth/signup', {
      method: 'POST',
      body: { full_name, email, password },
    }),
};

// --------------------------------------------------
// Events API
// --------------------------------------------------

export const eventsApi = {
  // Public list of events.
  getAll: () => request('/api/events'),

  // Single event details with organizer & review summary.
  getById: (id) => request(`/api/events/${id}`),

  // Events belonging to the logged-in user.
  getMine: () => request('/api/events/mine'),

  create: (eventData) =>
    request('/api/events', {
      method: 'POST',
      body: eventData,
    }),

  update: (id, eventData) =>
    request(`/api/events/${id}`, {
      method: 'PUT',
      body: eventData,
    }),

  delete: (id) =>
    request(`/api/events/${id}`, {
      method: 'DELETE',
    }),

  // Vendors assigned to an event.
  getVendors: (eventId) =>
    request(`/api/events/${eventId}/vendors`),

  addVendor: (eventId, { vendor_id, agreed_cost = 0 }) =>
    request(`/api/events/${eventId}/vendors`, {
      method: 'POST',
      body: { vendor_id, agreed_cost },
    }),

  removeVendor: (eventId, vendorId) =>
    request(`/api/events/${eventId}/vendors/${vendorId}`, {
      method: 'DELETE',
    }),
};

// --------------------------------------------------
// Bookings API
// Backend mounted at /bookings
// --------------------------------------------------

export const bookingsApi = {
  getMine: () => request('/bookings/mine'),

  create: ({ event_id, ticket_quantity }) =>
    request('/bookings/', {
      method: 'POST',
      body: {
        event_id: String(event_id),
        ticket_quantity,
      },
    }),

  pay: ({ booking_id, payment_method }) =>
    request('/bookings/pay', {
      method: 'POST',
      body: {
        booking_id: String(booking_id),
        payment_method,
      },
    }),
};

// --------------------------------------------------
// Reviews API
// Backend mounted at /api/reviews
// --------------------------------------------------

export const reviewsApi = {
  getByEvent: (eventId) => request(`/api/reviews/event/${eventId}`),

  getEligibility: (eventId) => request(`/api/reviews/eligibility/${eventId}`),

  getMine: () => request('/api/reviews/mine'),

  getOrganizerSummary: () => request('/api/reviews/organizer/summary'),

  create: ({ event_id, rating, comment, improvement_scope }) =>
    request('/api/reviews/', {
      method: 'POST',
      body: {
        event_id: Number(event_id),
        rating: Number(rating),
        comment: comment || null,
        improvement_scope: improvement_scope || null,
      },
    }),

  update: (reviewId, { rating, comment, improvement_scope }) =>
    request(`/api/reviews/${reviewId}`, {
      method: 'PUT',
      body: {
        rating: Number(rating),
        comment: comment || null,
        improvement_scope: improvement_scope || null,
      },
    }),

  delete: (reviewId) =>
    request(`/api/reviews/${reviewId}`, {
      method: 'DELETE',
    }),
};

// --------------------------------------------------
// Admin API
// --------------------------------------------------

export const adminApi = {
  getStats: () => request('/api/admin/stats'),
  getEvents: () => request('/api/admin/events'),
  getVenues: () => request('/api/admin/venues'),
  getVendors: () => request('/api/admin/vendors'),
};

// --------------------------------------------------
// Vendors API
// --------------------------------------------------

export const vendorsApi = {
  getAll: (params = {}) => {
    const searchParams = new URLSearchParams();

    if (params.service_id) {
      searchParams.set('service_id', params.service_id);
    }

    if (params.q) {
      searchParams.set('q', params.q);
    }

    const query = searchParams.toString();

    return request(
      `/api/vendors${query ? `?${query}` : ''}`
    );
  },

  getById: (id) =>
    request(`/api/vendors/${id}`),

  create: (vendorData) =>
    request('/api/vendors', {
      method: 'POST',
      body: vendorData,
    }),

  update: (id, vendorData) =>
    request(`/api/vendors/${id}`, {
      method: 'PUT',
      body: vendorData,
    }),

  delete: (id) =>
    request(`/api/vendors/${id}`, {
      method: 'DELETE',
    }),
};

// --------------------------------------------------
// Default export
// --------------------------------------------------

export default {
  API_BASE_URL,
  venues: venuesApi,
  categories: categoriesApi,
  services: servicesApi,
  auth: authApi,
  events: eventsApi,
  bookings: bookingsApi,
  reviews: reviewsApi,
  admin: adminApi,
  vendors: vendorsApi,
};
