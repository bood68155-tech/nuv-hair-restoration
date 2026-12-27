import { createBooking } from "@/lib/booking";

export const dynamic = "force-dynamic";

/**
 * POST /api/bookings — public booking form and AI assistant.
 * Bookings always start as `pending`; the clinic confirms them in the dashboard.
 */
export async function POST(request: Request) {
  return createBooking(request, { fromPublic: true });
}
