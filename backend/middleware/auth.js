import jwt from 'jsonwebtoken'

export function requireLogin(req, res, next) {
  try {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
    req.userId = jwt.verify(token, req.app.locals.secret, { algorithms: ['HS256'] }).sub
  } catch {
    return res.status(401).json({ message: 'Sign in again to continue.' })
  }
  next()
}

export async function requireMember(req, res, next) {
  const group = await req.app.locals.Group.findById(req.params.id)
  if (!group) return res.status(404).json({ message: 'Group not found.' })
  if (!group.memberIds.includes(req.userId)) {
    return res.status(403).json({ message: 'Only group members can access this group.' })
  }
  // The browser sends the version it displayed, including before a deletion.
  if (
    req.method !== 'GET' &&
    req.headers['if-match'] !== undefined &&
    req.headers['if-match'] !== '"' + group.revision + '"'
  ) {
    return res.status(409).json({ message: 'This group has changed. Reload before trying again.' })
  }
  req.group = group
  next()
}
