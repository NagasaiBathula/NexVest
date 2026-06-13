interface LogPayload {
  message: string;
  context?: string;
  durationMs?: number;
  ip?: string;
  error?: any;
  [key: string]: any;
}

const isServer = typeof window === 'undefined';

const sanitize = (obj: any): any => {
  if (!obj) return obj;
  if (typeof obj !== 'object') return obj;

  const sanitized = { ...obj };
  const sensitiveKeys = [
    'password', 'token', 'key', 'apiKey', 'secret', 'prompt', 'message', 'text',
    'allocation', 'equity', 'debt', 'gold', 'monthlySavingsTarget', 'projectedCorpus',
    'inflationAdjustedCorpus', 'totalInvested'
  ];

  for (const key in sanitized) {
    if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object') {
      sanitized[key] = sanitize(sanitized[key]);
    }
  }
  return sanitized;
};

const formatLog = (level: 'info' | 'warn' | 'error', payload: LogPayload) => {
  const { message, context, durationMs, error, ...rest } = payload;
  
  const logData: Record<string, any> = {
    timestamp: new Date().toISOString(),
    level,
    message,
    context: context || 'Application',
  };

  if (durationMs !== undefined) {
    logData.durationMs = durationMs;
  }

  if (error) {
    logData.error = {
      message: error.message || String(error),
      stack: error.stack,
    };
  }

  // Add other metadata, sanitizing it first
  if (Object.keys(rest).length > 0) {
    logData.metadata = sanitize(rest);
  }

  if (isServer) {
    // Structured JSON logging for serverless cloud environments (Vercel)
    console.log(JSON.stringify(logData));
  } else {
    // Clean, colorized logs for client-side devtools
    const colors = {
      info: '#4f46e5',   // indigo
      warn: '#f59e0b',   // amber
      error: '#e11d48',  // rose
    };
    
    console.log(
      `%c[${level.toUpperCase()}]%c ${logData.context}: ${logData.message}`,
      `color: ${colors[level]}; font-weight: bold;`,
      'color: inherit;',
      logData
    );
  }
};

export const logger = {
  info: (message: string, payload?: Omit<LogPayload, 'message'>) => {
    formatLog('info', { message, ...payload });
  },
  warn: (message: string, payload?: Omit<LogPayload, 'message'>) => {
    formatLog('warn', { message, ...payload });
  },
  error: (message: string, payload?: Omit<LogPayload, 'message'>) => {
    formatLog('error', { message, ...payload });
  },
};
