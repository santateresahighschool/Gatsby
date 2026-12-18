# 0003 Google sign-in, roles from school config

Status: accepted, 2026-12-17. Supersedes the password and HMAC-cookie auth of the old codebase.

## Decision

Everyone signs in with Google through Supabase Auth. Role comes from the school's config: an email on the student domain that is on the roster is a student, an email on the staff domain needs approval by an existing teacher, and anything else is refused with a clear message. There are no passwords, no reset codes and no invite codes.

## Why

Students already live in their school Google account, so one tap beats a password they will forget, and dropping password reset deletes a whole support job for the teacher. Clever and ClassLink SSO come later, at district stage, and must be included in the base price because Clever forbids charging for it.
