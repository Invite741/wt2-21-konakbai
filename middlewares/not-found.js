export function notFound(req, res) {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({
      error: 'NotFound',
      message: `Route ${req.method} ${req.originalUrl.split('?')[0]} does not exist`,
    });
  }
  res.status(404).render('error', {
    status: 404,
    title: 'Page not found',
    message: 'The page you are looking for does not exist.',
  });
}
