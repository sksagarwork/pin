import { ScheduleConfig, PinterestImage, QueueItem, QueueItemStatus } from '../types';

/**
 * Parses YYYY-MM-DD and HH:MM in local time and returns a Date object.
 */
function parseDateTime(dateStr: string, timeStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/**
 * Random Scheduler Engine
 */
export const schedulerEngine = {
  /**
   * Generates a randomized human-like posting schedule based on parameters.
   */
  generateRandomSchedule(config: ScheduleConfig, images: PinterestImage[]): QueueItem[] {
    if (images.length === 0) return [];

    const startDay = new Date(config.startDate + 'T00:00:00');
    const endDay = new Date(config.endDate + 'T00:00:00');
    
    // Calculate total number of days
    const diffTime = Math.abs(endDay.getTime() - startDay.getTime());
    const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    // Distribute uploadsCount across the days
    const uploadsPerDay = Math.floor(config.uploadsCount / totalDays);
    let remainingUploads = config.uploadsCount % totalDays;

    const distribution: number[] = Array(totalDays).fill(uploadsPerDay);
    // Randomly distribute the remaining uploads across the days
    for (let i = 0; i < remainingUploads; i++) {
      const randDay = Math.floor(Math.random() * totalDays);
      distribution[randDay]++;
    }

    const scheduledQueue: QueueItem[] = [];
    let imageIndex = 0;

    // Generate timestamps day-by-day
    for (let dayOffset = 0; dayOffset < totalDays; dayOffset++) {
      const currentDayDate = new Date(startDay);
      currentDayDate.setDate(startDay.getDate() + dayOffset);
      const dateStr = currentDayDate.toISOString().split('T')[0];

      const dailyCount = distribution[dayOffset];
      if (dailyCount === 0) continue;

      // Parse start and end times for this specific day
      const dailyStart = parseDateTime(dateStr, config.startTime);
      const dailyEnd = parseDateTime(dateStr, config.endTime);

      const startMs = dailyStart.getTime();
      const endMs = dailyEnd.getTime();
      const timeSpanMs = endMs - startMs;

      if (timeSpanMs <= 0) {
        // If times are inverted (e.g. 10 PM to 4 AM next day), extend endMs to next day
        const adjustedEndMs = endMs + (24 * 60 * 60 * 1000);
        const adjustedSpanMs = adjustedEndMs - startMs;
        
        // Generate slots in this adjusted window
        const dailyTimestamps = this.generateDailySlots(startMs, adjustedSpanMs, dailyCount);
        for (const timestamp of dailyTimestamps) {
          const img = images[imageIndex % images.length];
          imageIndex++;
          scheduledQueue.push(this.createQueueItem(img, timestamp));
        }
      } else {
        const dailyTimestamps = this.generateDailySlots(startMs, timeSpanMs, dailyCount);
        for (const timestamp of dailyTimestamps) {
          const img = images[imageIndex % images.length];
          imageIndex++;
          scheduledQueue.push(this.createQueueItem(img, timestamp));
        }
      }
    }

    // Sort queue items by scheduled time chronologically
    return scheduledQueue.sort((a, b) => a.scheduledTime - b.scheduledTime);
  },

  /**
   * Generates randomized, non-overlapping timestamps in a daily time frame.
   * Segments the span into equal sub-windows and places a randomized post inside each.
   */
  generateDailySlots(startMs: number, spanMs: number, count: number): number[] {
    const timestamps: number[] = [];
    const segmentSize = spanMs / count;

    for (let i = 0; i < count; i++) {
      const segmentStart = startMs + (i * segmentSize);
      
      // Keep within middle 80% of segment to avoid edge clustering
      const padding = segmentSize * 0.1;
      const range = segmentSize * 0.8;
      
      let randomOffset = padding + (Math.random() * range);
      let targetMs = Math.floor(segmentStart + randomOffset);

      // Humanize: round to random second, and shift minutes away from neat 00, 30 borders
      const dateObj = new Date(targetMs);
      const seconds = Math.floor(Math.random() * 60);
      dateObj.setSeconds(seconds);
      dateObj.setMilliseconds(0);

      // If minutes are perfectly 0 or 30, jitter them slightly
      let mins = dateObj.getMinutes();
      if (mins === 0 || mins === 30) {
        const jitter = Math.random() > 0.5 ? 1 : -1;
        dateObj.setMinutes(mins + jitter);
      }

      timestamps.push(dateObj.getTime());
    }

    return timestamps;
  },

  /**
   * Creates a structured QueueItem from a PinterestImage and a timestamp.
   */
  createQueueItem(image: PinterestImage, timestamp: number): QueueItem {
    return {
      id: Math.random().toString(36).substring(2, 11),
      imageId: image.id,
      imageName: image.name,
      imageType: image.type,
      title: image.metadata.title,
      description: image.metadata.description,
      altText: image.metadata.altText,
      destinationUrl: image.metadata.destinationUrl,
      board: image.metadata.board,
      tags: image.metadata.tags,
      scheduledTime: timestamp,
      status: 'queued',
      retryCount: 0
    };
  },

  /**
   * Helper to retrieve next upload card in sequence.
   */
  calculateNextUpload(queue: QueueItem[]): QueueItem | null {
    const queuedItems = queue.filter(item => item.status === 'queued');
    if (queuedItems.length === 0) return null;
    return queuedItems.reduce((closest, current) => {
      return current.scheduledTime < closest.scheduledTime ? current : closest;
    }, queuedItems[0]);
  },

  /**
   * Check remaining size of active queue items.
   */
  getRemainingUploads(queue: QueueItem[]): number {
    return queue.filter(item => item.status === 'queued' || item.status === 'uploading').length;
  }
};
