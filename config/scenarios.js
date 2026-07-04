const singleUser = __ENV.SINGLE_USER === 'true';

export const scenarios = singleUser
  ? {
      booking: {
        executor: 'constant-vus',
        //executor: 'per-vu-iterations',
        vus: 10,
        duration: '30s',
        //iterations: 1,
        exec: 'booking'
      }
    }
  : {
      booking: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
          { duration: '30s', target: 10 },
          { duration: '2m', target: 25 },
          { duration: '1m', target: 0 }
        ],
        exec: 'booking'
      }
    };
