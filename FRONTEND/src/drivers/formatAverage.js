/** 5 becomes 5.0, so that it reads as an average and not as one rating. */
export const formatAverage = (average) => average.toFixed(1);
