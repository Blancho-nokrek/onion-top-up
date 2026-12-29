import { NextResponse } from 'next/server';
import { executeAutomatedFulfillment } from '@/lib/services/fulfillment';

export async function POST(request: Request) {
  const secret = request.headers.get('x-internal-secret');
  const expected = process.env.SUPPLIER_WEBHOOK_SECRET;
  if (!expected || secret !== expected) {
    return NextResponse.json({ error: 'Unauthorized internal call' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { orderId?: string } | null;
  if (!body?.orderId) {
    return NextResponse.json({ error: 'orderId required' }, { status: 400 });
  }

  const order = await executeAutomatedFulfillment(body.orderId);
  return NextResponse.json({ ok: true, order });
}
