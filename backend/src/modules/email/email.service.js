async function enqueue(client, eventType, userId, payload) {
  await client.query(
    `INSERT INTO outbox_events (event_type, aggregate_type, aggregate_id, payload, status, available_at)
     VALUES ($1,'user',$2,$3::jsonb,'pending',now())`,
    [eventType, userId, JSON.stringify(payload)]
  );
}

export const emailService = {
  queueVerificationEmail(client, user, token) {
    return enqueue(client, 'email.verification', user.id, {
      to: user.email,
      lang: user.preferred_lang || 'fr',
      token,
    });
  },

  queuePasswordResetEmail(client, user, token) {
    return enqueue(client, 'email.password_reset', user.id, {
      to: user.email,
      lang: user.preferred_lang || 'fr',
      token,
    });
  },
};
