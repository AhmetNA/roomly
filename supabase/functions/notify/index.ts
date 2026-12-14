import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH_SIZE = 100;
// Gmail caps personal accounts at roughly 500 emails a day, so a nudge per task is
// rate limited.
const NUDGE_COOLDOWN_MS = 60 * 60 * 1000;

type Kind =
  | 'expense_added'
  | 'expense_edited'
  | 'item_added'
  | 'item_purchased'
  | 'debt_settled'
  | 'task_nudge';

// The body is composed here, not sent by the client: otherwise any caller could
// push arbitrary text to their housemates. It also can't reuse the app's i18n
// bundle from the server, so the few strings it needs are duplicated per locale
// and picked by the language each device registered with.
const STRINGS = {
  tr: {
    expense_added: (actor: string, subject: string, amount: string) =>
      `${actor} harcama ekledi: ${subject} · ${amount}`,
    expense_edited: (actor: string, subject: string, amount: string) =>
      `${actor} harcamayı güncelledi: ${subject} · ${amount}`,
    item_added: (actor: string, subject: string) => `${actor} listeye ekledi: ${subject}`,
    item_purchased: (actor: string, subject: string) => `${actor} aldı: ${subject}`,
    debt_settled: (actor: string, subject: string) => `${actor}, ${subject} ile hesabı kapattı`,
    task_nudge: (actor: string, subject: string) => `${actor} hatırlatıyor: ${subject}`,
  },
  en: {
    expense_added: (actor: string, subject: string, amount: string) =>
      `${actor} added an expense: ${subject} · ${amount}`,
    expense_edited: (actor: string, subject: string, amount: string) =>
      `${actor} updated an expense: ${subject} · ${amount}`,
    item_added: (actor: string, subject: string) => `${actor} added to the list: ${subject}`,
    item_purchased: (actor: string, subject: string) => `${actor} bought: ${subject}`,
    debt_settled: (actor: string, subject: string) => `${actor} settled up with ${subject}`,
    task_nudge: (actor: string, subject: string) => `${actor} is reminding you: ${subject}`,
  },
} as const;

const EMAIL_SUBJECT = { tr: 'Yan Oda hatırlatması', en: 'Yan Oda reminder' } as const;

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'missing_authorization' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;

  // Scoped to the caller's JWT, so every read below is filtered by the same RLS
  // the app runs under — a caller can only ever describe their own household.
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userError } = await asCaller.auth.getUser();
  if (userError || !userData.user) return json({ error: 'invalid_token' }, 401);

  let payload: { kind?: Kind; entityId?: string; memberId?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }

  const kind = payload.kind;
  if (!kind || !(kind in STRINGS.tr)) return json({ error: 'unknown_kind' }, 400);

  const { data: actor } = await asCaller
    .from('household_members')
    .select('id, name, household_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (!actor) return json({ error: 'not_in_household' }, 403);

  // Resolve what the notification is about from the database rather than from
  // the request, so the text can't be spoofed and can't leak another household.
  let subject = '';
  let amount = '';

  // Only set for the expense kinds: an expense concerns the people who owe a
  // share of it or put money toward it, and nobody else needs interrupting. An
  // edit that drops someone therefore does not reach them — they simply stop
  // seeing it, which is a separate product question.
  let involvedMemberIds: string[] | null = null;

  const isExpenseKind = kind === 'expense_added' || kind === 'expense_edited';

  if (isExpenseKind) {
    const { data } = await asCaller
      .from('expenses')
      .select('title, total_amount, expense_splits(member_id), expense_payments(member_id)')
      .eq('id', payload.entityId ?? '')
      .eq('household_id', actor.household_id)
      .maybeSingle();
    if (!data) return json({ error: 'entity_not_found' }, 404);
    subject = data.title;
    amount = Number(data.total_amount).toFixed(2);
    involvedMemberIds = Array.from(
      new Set([
        ...(data.expense_splits ?? []).map((row: { member_id: string }) => row.member_id),
        ...(data.expense_payments ?? []).map((row: { member_id: string }) => row.member_id),
      ]),
    );
  } else if (kind === 'task_nudge') {
    const { data } = await asCaller
      .from('tasks')
      .select('title, status, task_assignees(member_id)')
      .eq('id', payload.entityId ?? '')
      .eq('household_id', actor.household_id)
      .maybeSingle();
    if (!data) return json({ error: 'entity_not_found' }, 404);
    if (data.status === 'done') return json({ error: 'task_done' }, 409);
    subject = data.title;
    involvedMemberIds = (data.task_assignees ?? []).map(
      (row: { member_id: string }) => row.member_id,
    );
  } else if (kind === 'item_added' || kind === 'item_purchased') {
    const { data } = await asCaller
      .from('shopping_items')
      .select('name')
      .eq('id', payload.entityId ?? '')
      .eq('household_id', actor.household_id)
      .maybeSingle();
    if (!data) return json({ error: 'entity_not_found' }, 404);
    subject = data.name;
  } else {
    // Settling marks many rows at once and leaves nothing new to read back, so
    // the message names the other person instead of an amount.
    const { data } = await asCaller
      .from('household_members')
      .select('name')
      .eq('id', payload.memberId ?? '')
      .eq('household_id', actor.household_id)
      .maybeSingle();
    if (!data) return json({ error: 'entity_not_found' }, 404);
    subject = data.name;
  }

  // Service role from here: recipients' tokens are deliberately unreadable to
  // any signed-in user, including this caller.
  const asService = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  if (kind === 'task_nudge') {
    const { data: last } = await asService
      .from('task_nudges')
      .select('nudged_at')
      .eq('task_id', payload.entityId!)
      .maybeSingle();
    const elapsed = last ? Date.now() - new Date(last.nudged_at).getTime() : Infinity;
    if (elapsed < NUDGE_COOLDOWN_MS) {
      return json({ error: 'cooldown', retryAfterMs: NUDGE_COOLDOWN_MS - elapsed }, 429);
    }
  }

  let housemateQuery = asService
    .from('household_members')
    .select('user_id')
    .eq('household_id', actor.household_id)
    .neq('user_id', userData.user.id);

  if (involvedMemberIds) {
    // An expense nobody else is part of has no one left to tell.
    if (involvedMemberIds.length === 0) return json({ sent: 0 }, 200);
    housemateQuery = housemateQuery.in('id', involvedMemberIds);
  }

  const { data: housemates } = await housemateQuery;

  const candidateIds = (housemates ?? []).map((m) => m.user_id).filter(Boolean);
  const { data: allowedIds, error: blockError } = await asService.rpc('allowed_notification_recipients', {
    actor_user_id: userData.user.id,
    candidate_user_ids: candidateIds,
  });
  // Fail closed: a block lookup failure must never send a blocked person's alert.
  if (blockError) return json({ error: 'recipient_filter_failed' }, 503);
  const recipientIds = allowedIds ?? [];
  if (recipientIds.length === 0) return json({ sent: 0 }, 200);

  const { data: tokenRows } = await asService
    .from('push_tokens')
    .select('token, locale, user_id')
    .in('user_id', recipientIds);
  const tokens = tokenRows ?? [];

  let emailed = 0;
  if (kind === 'task_nudge') {
    emailed = await emailNudge(asService, recipientIds, tokens, actor.name, subject);
  }

  if (tokens.length === 0) {
    if (emailed > 0) await recordNudge(asService, payload.entityId!);
    return json({ sent: 0, emailed }, 200);
  }

  const messages = tokens.map((row) => {
    const strings = STRINGS[row.locale === 'en' ? 'en' : 'tr'];
    const body = isExpenseKind
      ? strings[kind](actor.name, subject, amount)
      : strings[kind](actor.name, subject);
    return { to: row.token, title: 'Yan Oda', body, sound: 'default' };
  });

  const stale: string[] = [];
  let sent = 0;

  for (let i = 0; i < messages.length; i += EXPO_BATCH_SIZE) {
    const batch = messages.slice(i, i + EXPO_BATCH_SIZE);
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(batch),
    });

    if (!response.ok) continue;

    const result = await response.json();
    const tickets = Array.isArray(result?.data) ? result.data : [];
    tickets.forEach((ticket: { status?: string; details?: { error?: string } }, index: number) => {
      if (ticket?.status === 'ok') {
        sent += 1;
      } else if (ticket?.details?.error === 'DeviceNotRegistered') {
        stale.push(batch[index].to);
      }
    });
  }

  // A token stays valid until the app is uninstalled or reinstalled; without
  // this, dead devices are retried on every event forever.
  if (stale.length > 0) {
    await asService.from('push_tokens').delete().in('token', stale);
  }

  // Only a nudge that reached someone starts the cooldown, so the sender can retry
  // right after an assignee turns notifications on.
  if (kind === 'task_nudge' && sent + emailed > 0) await recordNudge(asService, payload.entityId!);

  return json({ sent, emailed, removed: stale.length }, 200);
});

async function recordNudge(asService: SupabaseClient, taskId: string) {
  await asService
    .from('task_nudges')
    .upsert({ task_id: taskId, nudged_at: new Date().toISOString() });
}

// Optional: without Gmail credentials the nudge still goes out as a push. Members
// already have an email from sign-up, so it is read from Auth, never from the client.
// Supabase Edge Functions block outbound ports 25 and 587, hence implicit TLS on 465.
async function emailNudge(
  asService: SupabaseClient,
  userIds: string[],
  tokens: { user_id: string; locale: string | null }[],
  actorName: string,
  subject: string,
): Promise<number> {
  const user = Deno.env.get('GMAIL_USER');
  const pass = Deno.env.get('GMAIL_APP_PASSWORD');
  if (!user || !pass) return 0;

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  let emailed = 0;
  for (const userId of userIds) {
    const { data } = await asService.auth.admin.getUserById(userId);
    const email = data.user?.email;
    if (!email) continue;
    const locale = tokens.find((row) => row.user_id === userId)?.locale === 'en' ? 'en' : 'tr';
    try {
      await transporter.sendMail({
        from: `Yan Oda <${user}>`,
        to: email,
        subject: EMAIL_SUBJECT[locale],
        text: STRINGS[locale].task_nudge(actorName, subject),
      });
      emailed += 1;
    } catch (error) {
      console.error('nudge email failed', error instanceof Error ? error.message : error);
    }
  }
  transporter.close();
  return emailed;
}
