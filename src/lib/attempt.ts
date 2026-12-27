const AT_A_TIME = 4;

// Does the same work for each item, a few at a time, and returns what failed
export const attempt = async <T>(items: T[], work: (item: T) => Promise<unknown>) => {
  const failed: { item: T; error: Error }[] = [];
  for (let i = 0; i < items.length; i += AT_A_TIME) {
    await Promise.all(
      items
        .slice(i, i + AT_A_TIME)
        .map((item) => work(item).catch((error: Error) => failed.push({ item, error })))
    );
  }
  return failed;
};
