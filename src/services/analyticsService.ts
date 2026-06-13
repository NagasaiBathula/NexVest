import posthog from 'posthog-js';

const posthogKey = import.meta.env.VITE_POSTHOG_KEY || '';
const posthogHost = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';

// Initialize PostHog if key is available
if (posthogKey) {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    person_profiles: 'identified_only',
    capture_pageview: false, // Custom control pageview tracking
  });
}

/**
 * Reusable analytics helper to track product events.
 * Strictly avoids logging passwords, allocations, prompts, or financial metrics.
 */
export const trackEvent = (eventName: string, properties?: Record<string, any>) => {
  try {
    // Sanitize properties to prevent accidental leak of sensitive financial or personal data
    const sanitizedProps = properties ? { ...properties } : {};
    
    // Explicitly strip any properties that might contain financial values or Gemini prompts
    const sensitiveKeys = [
      'password', 'token', 'allocation', 'equity', 'debt', 'gold', 
      'prompt', 'message', 'text', 'monthlySavingsTarget', 'income', 
      'projectedCorpus', 'inflationAdjustedCorpus', 'totalInvested', 
      'financialGoal', 'suggestions', 'stocks', 'etf'
    ];
    
    sensitiveKeys.forEach(key => {
      if (key in sanitizedProps) {
        delete sanitizedProps[key];
      }
    });

    sanitizedProps.timestamp = new Date().toISOString();
    
    if (posthogKey) {
      posthog.capture(eventName, sanitizedProps);
    } else {
      console.log(`[Analytics - DevMode] ${eventName}:`, sanitizedProps);
    }
  } catch (err) {
    console.error('Failed to track event:', err);
  }
};

/**
 * Identify user when they authenticate
 */
export const identifyUser = (userId: string, email?: string) => {
  try {
    if (posthogKey) {
      posthog.identify(userId, email ? { email } : undefined);
    } else {
      console.log(`[Analytics - DevMode] Identified User ${userId} (${email || 'No email'})`);
    }
  } catch (err) {
    console.error('Failed to identify user:', err);
  }
};

/**
 * Reset user session on logout
 */
export const resetUser = () => {
  try {
    if (posthogKey) {
      posthog.reset();
    } else {
      console.log(`[Analytics - DevMode] Reset User Session`);
    }
  } catch (err) {
    console.error('Failed to reset user sessions:', err);
  }
};
