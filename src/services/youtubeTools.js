const FIELD_NOTE =
  'Use the exact field name from the loaded YouTube JSON (copy it character-for-character).';

export const YOUTUBE_TOOL_DECLARATIONS = [
  {
    name: 'generateImage',
    description:
      'Generate a new image from a text prompt, optionally using the most recent attached image as an anchor. ' +
      'Return a base64 PNG for display and download.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: { type: 'STRING', description: 'The image prompt from the user.' },
        anchor_image_index: {
          type: 'NUMBER',
          description:
            'Optional index of the attached image to use as an anchor (0 = first image in the latest message).',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Plot a numeric metric (views, likes, comments, duration, etc.) versus time (release date) for the channel videos. ' +
      FIELD_NOTE,
    parameters: {
      type: 'OBJECT',
      properties: {
        metric: { type: 'STRING', description: `Numeric field to plot. ${FIELD_NOTE}` },
        time_field: {
          type: 'STRING',
          description:
            'Date field to use for the x-axis (default release_date). Use the exact field name.',
        },
        top_n: {
          type: 'NUMBER',
          description: 'Optional number of points to plot (default all, max 100).',
        },
      },
      required: ['metric'],
    },
  },
  {
    name: 'play_video',
    description:
      'Select a video from the loaded channel JSON and return a clickable card (title + thumbnail) to open it on YouTube. ' +
      'Match by title, ordinal (first/second/third), or most viewed.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Full or partial video title to match.' },
        ordinal: {
          type: 'NUMBER',
          description: '1-based index of the video in the current list (e.g., 1 = first).',
        },
        most_viewed: {
          type: 'BOOLEAN',
          description: 'If true, select the video with the highest view_count.',
        },
      },
      required: [],
    },
  },
  {
    name: 'compute_stats_json',
    description:
      'Compute mean, median, std, min, and max for a numeric field in the YouTube channel JSON. ' +
      FIELD_NOTE,
    parameters: {
      type: 'OBJECT',
      properties: {
        field: { type: 'STRING', description: `Numeric field to analyze. ${FIELD_NOTE}` },
      },
      required: ['field'],
    },
  },
];

const normalizeKey = (val) => String(val || '').toLowerCase().replace(/[\s_-]+/g, '');

const resolveField = (videos, field) => {
  if (!videos?.length) return field;
  const keys = Object.keys(videos[0] || {});
  if (keys.includes(field)) return field;
  const target = normalizeKey(field);
  return keys.find((k) => normalizeKey(k) === target) || field;
};

const numericValues = (videos, field) =>
  videos.map((v) => parseFloat(v[field])).filter((v) => !isNaN(v));

const median = (sorted) =>
  sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

const fmt = (n) => +n.toFixed(4);

export const buildYouTubeJsonSummary = (videos, channelUrl = '') => {
  if (!videos?.length) return '';
  const fields = Object.keys(videos[0]);
  const lines = [
    `**YouTube channel data** (${videos.length} videos)`,
    channelUrl ? `Channel URL: ${channelUrl}` : null,
    `Fields: ${fields.join(', ')}`,
    '',
  ].filter(Boolean);
  return lines.join('\n');
};

const pickVideoByTitle = (videos, title) => {
  const needle = normalizeKey(title);
  const exact = videos.find((v) => normalizeKey(v.title) === needle);
  if (exact) return exact;
  return videos.find((v) => normalizeKey(v.title).includes(needle));
};

const findMostViewed = (videos, viewField) => {
  let best = null;
  let bestVal = -Infinity;
  videos.forEach((v) => {
    const val = parseFloat(v[viewField]);
    if (!isNaN(val) && val > bestVal) {
      bestVal = val;
      best = v;
    }
  });
  return best;
};

const generateImageFromPrompt = async (prompt, anchorImage) => {
  const canvas = document.createElement('canvas');
  const width = 768;
  const height = 512;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (anchorImage?.data) {
    const img = new Image();
    img.src = `data:${anchorImage.mimeType || 'image/png'};base64,${anchorImage.data}`;
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
    });
    ctx.drawImage(img, 0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#1f2937');
    grad.addColorStop(1, '#6366f1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, height - 120, width, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Inter, Arial, sans-serif';
  const text = prompt.length > 120 ? `${prompt.slice(0, 117)}…` : prompt;
  ctx.fillText(text, 24, height - 70);
  ctx.font = '16px Inter, Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('Generated by Lisa', 24, height - 38);

  const dataUrl = canvas.toDataURL('image/png');
  return { data: dataUrl.split(',')[1], mimeType: 'image/png', width, height };
};

export const executeYouTubeTool = async (toolName, args, context) => {
  const videos = context?.videos || [];
  const images = context?.images || [];

  switch (toolName) {
    case 'generateImage': {
      const prompt = args.prompt || 'Generated image';
      const index = args.anchor_image_index ?? 0;
      const anchor = images[index] || images[0];
      const result = await generateImageFromPrompt(prompt, anchor);
      return {
        _imageType: 'generated',
        prompt,
        ...result,
      };
    }
    case 'plot_metric_vs_time': {
      if (!videos.length) return { error: 'No YouTube JSON loaded.' };
      const metricField = resolveField(videos, args.metric);
      const timeField = resolveField(videos, args.time_field || 'release_date');
      const values = videos
        .map((v) => ({
          dateRaw: v[timeField],
          date: new Date(v[timeField]),
          value: parseFloat(v[metricField]),
          title: v.title || '',
        }))
        .filter((v) => !isNaN(v.value) && v.date.toString() !== 'Invalid Date')
        .sort((a, b) => a.date - b.date);

      const maxPoints = Math.min(args.top_n || values.length, 100);
      const data = values.slice(0, maxPoints).map((v) => ({
        dateLabel: v.date.toISOString().slice(0, 10),
        value: v.value,
        title: v.title,
      }));

      return {
        _chartType: 'metric_time',
        metric: metricField,
        timeField,
        data,
      };
    }
    case 'play_video': {
      if (!videos.length) return { error: 'No YouTube JSON loaded.' };
      const viewField = resolveField(videos, 'view_count');
      let selected = null;
      if (args.most_viewed) {
        selected = findMostViewed(videos, viewField);
      } else if (args.ordinal) {
        const idx = Math.max(1, Math.floor(args.ordinal)) - 1;
        selected = videos[idx] || null;
      } else if (args.title) {
        selected = pickVideoByTitle(videos, args.title);
      }
      if (!selected)
        return { error: 'No matching video found. Try a different title or ordinal.' };
      return {
        _videoCard: true,
        title: selected.title,
        thumbnail_url: selected.thumbnail_url || selected.thumbnail || null,
        video_url: selected.video_url,
      };
    }
    case 'compute_stats_json': {
      if (!videos.length) return { error: 'No YouTube JSON loaded.' };
      const field = resolveField(videos, args.field);
      const vals = numericValues(videos, field);
      if (!vals.length) return { error: `No numeric values found for "${field}".` };
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sorted = [...vals].sort((a, b) => a - b);
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      return {
        field,
        count: vals.length,
        mean: fmt(mean),
        median: fmt(median(sorted)),
        std: fmt(Math.sqrt(variance)),
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
    }
    default:
      return { error: `Unknown tool: ${toolName}` };
  }
};
