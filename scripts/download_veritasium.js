const fs = require('fs');
const path = require('path');
const ytdl = require('@distube/ytdl-core');
const { YoutubeTranscript } = require('youtube-transcript');

const CHANNEL_URL = 'https://www.youtube.com/@veritasium';
const CHANNEL_ID = 'UCHnyfMqiRRG1u-2MsSQLbXA';
const MAX_VIDEOS = 10;

const toNumber = (val) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

const fetchTranscript = async (videoId) => {
  try {
    const lines = await YoutubeTranscript.fetchTranscript(videoId);
    return lines.map((l) => l.text).join(' ');
  } catch {
    return null;
  }
};

const run = async () => {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
  const feedRes = await fetch(feedUrl);
  if (!feedRes.ok) throw new Error(`Failed to load RSS feed: ${feedRes.status}`);
  const feedText = await feedRes.text();
  const entries = feedText.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const items = entries.slice(0, MAX_VIDEOS).map((entry) => {
    const linkMatch = entry.match(/<link[^>]*href="([^"]+)"/);
    const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
    return {
      url: linkMatch ? linkMatch[1] : null,
      title: titleMatch ? titleMatch[1] : null,
    };
  }).filter((item) => item.url);

  const results = [];
  for (const item of items) {
    const info = await ytdl.getInfo(item.url);
    const details = info.videoDetails || {};
    const videoId = details.videoId || ytdl.getURLVideoID(item.url);
    const transcript = await fetchTranscript(videoId);
    const thumbnails = details.thumbnails || [];
    const thumbnailUrl = thumbnails.length ? thumbnails[thumbnails.length - 1].url : null;

    results.push({
      video_id: videoId,
      title: details.title || item.title || null,
      description: details.shortDescription || details.description || null,
      transcript,
      duration: toNumber(details.lengthSeconds),
      release_date: details.publishDate || details.uploadDate || null,
      view_count: toNumber(details.viewCount),
      like_count: toNumber(details.likes),
      comment_count: toNumber(details.commentCount),
      video_url: details.video_url || `https://www.youtube.com/watch?v=${videoId}`,
      thumbnail_url: thumbnailUrl || item.bestThumbnail?.url || null,
      channel_name: details.author?.name || details.author || null,
      channel_url: details.author?.channel_url || null,
    });
  }

  const payload = {
    channel_url: CHANNEL_URL,
    fetched_at: new Date().toISOString(),
    videos: results,
  };

  const outPath = path.join(__dirname, '..', 'public', 'veritasium_channel.json');
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(`Saved ${results.length} videos to ${outPath}`);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
