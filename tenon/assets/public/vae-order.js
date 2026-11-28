// Configure the public segmentation gallery before the viewer selects its first example.
{
  const examples = window.TENON_VIDEO_DATA.benchmarks.examples.vae;
  for (const example of examples) {
    const base = `assets/public/comparisons/benchmark-vae-${example.id}`;
    example.video = base + '.mp4';
    example.poster = base + '.webp';
    delete example.video_revision;
  }

  const firstFive = ['101564', '102100', '46430', '47686', '101917'];
  const rank = id => {
    const index = firstFive.indexOf(id);
    return index < 0 ? firstFive.length : index;
  };
  examples.sort((a, b) => rank(a.id) - rank(b.id));
}
