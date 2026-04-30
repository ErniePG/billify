const normalizeString = (value) => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed || null
}

const splitFullName = (value) => {
  const fullName = normalizeString(value)
  if (!fullName) {
    return { firstName: null, lastName: null }
  }

  const parts = fullName.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: null }
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  }
}

export const buildProfileFromAuthUser = (authUser) => {
  if (!authUser) return {}

  const metadata = authUser.user_metadata || authUser.raw_user_meta_data || {}
  const derivedName = splitFullName(metadata.full_name || metadata.name)

  return {
    email: normalizeString(authUser.email),
    first_name:
      normalizeString(metadata.first_name) ||
      normalizeString(metadata.given_name) ||
      derivedName.firstName,
    last_name:
      normalizeString(metadata.last_name) ||
      normalizeString(metadata.family_name) ||
      derivedName.lastName,
    phone: normalizeString(metadata.phone),
    avatar_url:
      normalizeString(metadata.avatar_url) ||
      normalizeString(metadata.picture),
  }
}
