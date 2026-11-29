export function GET() {
  return Response.json({
    status: 'ok',
    app: 'choretroopers',
    timestamp: new Date().toISOString(),
  });
}
