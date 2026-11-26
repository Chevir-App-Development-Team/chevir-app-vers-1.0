// /icma/ qeydiyyat formunun Supabase göndərişi - yalnız INSERT (heç bir oxuma/sorğu yoxdur),
// ona görə Authorization başlığı lazım deyil: "publishable" açar Supabase REST-in `apikey`
// başlığında kifayətdir (JWT deyil). Cədvəl (community_signups) və onun insert-only RLS
// siyasəti artıq Supabase tərəfində qurulub.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export async function submitCommunitySignup(payload) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('[community] VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY tapılmadı (.env yoxla)')
    return { ok: false, duplicate: false }
  }

  let res
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/community_signups`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    })
  } catch (err) {
    console.error('[community] şəbəkə xətası', err)
    return { ok: false, duplicate: false }
  }

  if (res.status === 201) return { ok: true, duplicate: false }
  // Eyni e-poçt artıq varsa məlumat sızdırmamaq üçün istifadəçiyə uğur kimi göstərilir
  // (çağıran tərəf bunu bilir, amma mesaj dəyişmir).
  if (res.status === 409) return { ok: true, duplicate: true }

  console.error('[community] gözlənilməyən status', res.status)
  return { ok: false, duplicate: false }
}
