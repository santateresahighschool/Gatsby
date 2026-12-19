// Review says "All caught up" only for a queue that was emptied; a school with no shifts and no signups has never had one.
export const neverHadCheckins = (shifts: number, signups: number) => shifts === 0 && signups === 0;
