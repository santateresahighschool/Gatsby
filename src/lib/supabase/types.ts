export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      access_grants: {
        Row: {
          capability: string
          expires_at: string | null
          granted_at: string
          granted_by: string
          id: string
          person_id: string
          preset: string | null
          restored_from: string | null
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          school_id: string
          scope_audience: string | null
          scope_id: string | null
          scope_kind: string
          _grant_live: boolean | null
        }
        ComputedFields: "_grant_live"
        Insert: {
          capability: string
          expires_at?: string | null
          granted_at?: string
          granted_by: string
          id?: string
          person_id: string
          preset?: string | null
          restored_from?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          school_id: string
          scope_audience?: string | null
          scope_id?: string | null
          scope_kind: string
        }
        Update: {
          capability?: string
          expires_at?: string | null
          granted_at?: string
          granted_by?: string
          id?: string
          person_id?: string
          preset?: string | null
          restored_from?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          school_id?: string
          scope_audience?: string | null
          scope_id?: string | null
          scope_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "access_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "access_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "access_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "access_grants_restored_from_fkey"
            columns: ["restored_from"]
            isOneToOne: false
            referencedRelation: "access_grants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "access_grants_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "access_grants_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      access_log: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          detail: NonNullable<Json>
          grant_id: string | null
          id: number
          school_id: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          detail?: NonNullable<Json>
          grant_id?: string | null
          id?: never
          school_id: string
          target_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          detail?: NonNullable<Json>
          grant_id?: string | null
          id?: never
          school_id?: string
          target_id?: string
        }
        Relationships: []
      }
      batch_items: {
        Row: {
          batch_id: string
          before: NonNullable<Json>
          entry_id: string | null
          id: number
          signup_id: string | null
          undo_result: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          before?: NonNullable<Json>
          entry_id?: string | null
          id?: never
          signup_id?: string | null
          undo_result?: string | null
        }
        Update: {
          batch_id?: string
          before?: NonNullable<Json>
          entry_id?: string | null
          id?: never
          signup_id?: string | null
          undo_result?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_items_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "hours_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_items_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "batch_items_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "batch_items_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "batch_items_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      batches: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          result: Json | null
          school_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id: string
          kind: string
          result?: Json | null
          school_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          result?: Json | null
          school_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "batches_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "batches_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      canvas_assignments: {
        Row: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          canvas_group_id: number | null
          created_at: string
          created_by: string | null
          due_at: string | null
          freeze_reason: string | null
          frozen_at: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          synced_fingerprint: string | null
          target_ceiling: number
          target_floor: number
          target_hours: number | null
          term_id: string
        }
        ComputedFields: never
        Insert: {
          canvas_assignment_id?: number | null
          canvas_course_id: number
          canvas_group_id?: number | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          freeze_reason?: string | null
          frozen_at?: string | null
          hours_goal: number
          id?: string
          name: string
          points_possible?: number
          school_id: string
          status?: string
          synced_fingerprint?: string | null
          target_ceiling?: number
          target_floor?: number
          target_hours?: number | null
          term_id: string
        }
        Update: {
          canvas_assignment_id?: number | null
          canvas_course_id?: number
          canvas_group_id?: number | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          freeze_reason?: string | null
          frozen_at?: string | null
          hours_goal?: number
          id?: string
          name?: string
          points_possible?: number
          school_id?: string
          status?: string
          synced_fingerprint?: string | null
          target_ceiling?: number
          target_floor?: number
          target_hours?: number | null
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canvas_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_assignments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_assignments_term_id_school_id_fkey"
            columns: ["term_id", "school_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      canvas_links: {
        Row: {
          canvas_user_id: number
          enrolled_at: string | null
          left_at: string | null
          matched_at: string
          matched_by: string
          person_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          canvas_user_id: number
          enrolled_at?: string | null
          left_at?: string | null
          matched_at?: string
          matched_by: string
          person_id: string
          school_id: string
        }
        Update: {
          canvas_user_id?: number
          enrolled_at?: string | null
          left_at?: string | null
          matched_at?: string
          matched_by?: string
          person_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canvas_links_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "canvas_links_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id", "school_id"]
          },
          {
            foreignKeyName: "canvas_links_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id", "school_id"]
          },
        ]
      }
      canvas_overrides: {
        Row: {
          assignment_id: string
          kind: string
          person_id: string
          reason: string
          school_id: string
          score: number | null
          set_at: string
          set_by: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          kind: string
          person_id: string
          reason: string
          school_id: string
          score?: number | null
          set_at?: string
          set_by: string
        }
        Update: {
          assignment_id?: string
          kind?: string
          person_id?: string
          reason?: string
          school_id?: string
          score?: number | null
          set_at?: string
          set_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "canvas_overrides_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "canvas_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_overrides_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "canvas_overrides_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id", "school_id"]
          },
          {
            foreignKeyName: "canvas_overrides_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id", "school_id"]
          },
          {
            foreignKeyName: "canvas_overrides_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_overrides_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_overrides_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      canvas_push_batches: {
        Row: {
          assignment_id: string
          before: NonNullable<Json>
          canvas_progress_id: string | null
          confirmed_at: string | null
          counts: NonNullable<Json>
          created_at: string
          created_by: string
          finished_at: string | null
          id: string
          items: NonNullable<Json>
          school_id: string
          send_after: string | null
          status: string
          target_hours: number
          target_state: NonNullable<Json>
          undo_of: string | null
          undone_at: string | null
          unlinked: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          before?: NonNullable<Json>
          canvas_progress_id?: string | null
          confirmed_at?: string | null
          counts?: NonNullable<Json>
          created_at?: string
          created_by: string
          finished_at?: string | null
          id: string
          items?: NonNullable<Json>
          school_id: string
          send_after?: string | null
          status?: string
          target_hours: number
          target_state?: NonNullable<Json>
          undo_of?: string | null
          undone_at?: string | null
          unlinked?: NonNullable<Json>
        }
        Update: {
          assignment_id?: string
          before?: NonNullable<Json>
          canvas_progress_id?: string | null
          confirmed_at?: string | null
          counts?: NonNullable<Json>
          created_at?: string
          created_by?: string
          finished_at?: string | null
          id?: string
          items?: NonNullable<Json>
          school_id?: string
          send_after?: string | null
          status?: string
          target_hours?: number
          target_state?: NonNullable<Json>
          undo_of?: string | null
          undone_at?: string | null
          unlinked?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "canvas_push_batches_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "canvas_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_push_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_push_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_push_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_push_batches_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_push_batches_undo_of_fkey"
            columns: ["undo_of"]
            isOneToOne: false
            referencedRelation: "canvas_push_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      canvas_pushes: {
        Row: {
          assignment_id: string
          attempts: number
          batch_id: string | null
          error: string | null
          excused: boolean
          hours: number
          id: string
          last_sent_at: string | null
          last_sent_excused: boolean
          last_sent_hours: number | null
          last_sent_score: number | null
          person_id: string
          queued_at: string
          school_id: string
          score: number
          send_excused: boolean
          send_score: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          attempts?: number
          batch_id?: string | null
          error?: string | null
          excused?: boolean
          hours: number
          id?: string
          last_sent_at?: string | null
          last_sent_excused?: boolean
          last_sent_hours?: number | null
          last_sent_score?: number | null
          person_id: string
          queued_at?: string
          school_id: string
          score: number
          send_excused?: boolean
          send_score?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          attempts?: number
          batch_id?: string | null
          error?: string | null
          excused?: boolean
          hours?: number
          id?: string
          last_sent_at?: string | null
          last_sent_excused?: boolean
          last_sent_hours?: number | null
          last_sent_score?: number | null
          person_id?: string
          queued_at?: string
          school_id?: string
          score?: number
          send_excused?: boolean
          send_score?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "canvas_pushes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "canvas_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_pushes_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "canvas_push_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_pushes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canvas_pushes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_pushes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "canvas_pushes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_proposals: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          leave_at: string
          person_id: string
          reply: string
          school_id: string
          session_id: string
          signup_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          leave_at: string
          person_id: string
          reply: string
          school_id: string
          session_id: string
          signup_id: string
          status?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          leave_at?: string
          person_id?: string
          reply?: string
          school_id?: string
          session_id?: string
          signup_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_proposals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_proposals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "checkout_proposals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "checkout_proposals_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_proposals_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "checkout_proposals_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "checkout_proposals_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_proposals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_proposals_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "checkout_proposals_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "checkout_proposals_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "checkout_proposals_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      door_scans: {
        Row: {
          actor_id: string
          created_at: string
          item_id: string
          result: NonNullable<Json>
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          item_id: string
          result: NonNullable<Json>
          shift_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          item_id?: string
          result?: NonNullable<Json>
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "door_scans_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "door_scans_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "door_scans_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "door_scans_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "door_scans_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          archived_at: string | null
          audience: string
          created_at: string
          created_by: string | null
          credit_rule: string
          description: string
          drop_in: boolean
          fixed_hours: number
          group_id: string | null
          id: string
          import_key: string | null
          import_run_id: string | null
          location: string
          school_id: string
          tag: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          audience?: string
          created_at?: string
          created_by?: string | null
          credit_rule?: string
          description?: string
          drop_in?: boolean
          fixed_hours?: number
          group_id?: string | null
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          location?: string
          school_id: string
          tag?: string | null
          title: string
        }
        Update: {
          archived_at?: string | null
          audience?: string
          created_at?: string
          created_by?: string | null
          credit_rule?: string
          description?: string
          drop_in?: boolean
          fixed_hours?: number
          group_id?: string | null
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          location?: string
          school_id?: string
          tag?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "events_group_fk"
            columns: ["group_id", "school_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "events_import_run_id_fkey"
            columns: ["import_run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          school_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      hours_entries: {
        Row: {
          account_code: string | null
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
          import_key: string | null
          import_run_id: string | null
          kind: string
          pay: string
          person_id: string
          reason: string
          request_id: string | null
          school_id: string
          signup_id: string | null
          term_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          account_code?: string | null
          created_at?: string
          created_by?: string | null
          effective_at?: string
          hours: number
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          kind: string
          pay?: string
          person_id: string
          reason: string
          request_id?: string | null
          school_id: string
          signup_id?: string | null
          term_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          account_code?: string | null
          created_at?: string
          created_by?: string | null
          effective_at?: string
          hours?: number
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          kind?: string
          pay?: string
          person_id?: string
          reason?: string
          request_id?: string | null
          school_id?: string
          signup_id?: string | null
          term_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hours_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_entries_import_run_id_fkey"
            columns: ["import_run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_entries_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_entries_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "hours_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["dispute_id"]
          },
          {
            foreignKeyName: "hours_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "hours_entries_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "hours_entries_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "hours_entries_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_term_fk"
            columns: ["term_id", "school_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "hours_entries_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_entries_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_entries_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      hours_requests: {
        Row: {
          client_request_id: string | null
          created_at: string
          description: string
          hours: number
          id: string
          person_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          signup_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          client_request_id?: string | null
          created_at?: string
          description: string
          hours: number
          id?: string
          person_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          signup_id?: string | null
          status?: string
        }
        Update: {
          client_request_id?: string | null
          created_at?: string
          description?: string
          hours?: number
          id?: string
          person_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          signup_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hours_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "hours_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hours_requests_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "hours_requests_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "hours_requests_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "hours_requests_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      import_runs: {
        Row: {
          applied_at: string | null
          created_at: string
          created_by: string | null
          decisions: NonNullable<Json>
          id: string
          kind: string
          locked_at: string | null
          number: number
          plan: Json | null
          report: Json | null
          school_id: string
          source_sha256: string | null
          status: string
          undo_reason: string | null
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          created_at?: string
          created_by?: string | null
          decisions?: NonNullable<Json>
          id?: string
          kind: string
          locked_at?: string | null
          number?: never
          plan?: Json | null
          report?: Json | null
          school_id: string
          source_sha256?: string | null
          status?: string
          undo_reason?: string | null
          undone_at?: string | null
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          created_by?: string | null
          decisions?: NonNullable<Json>
          id?: string
          kind?: string
          locked_at?: string | null
          number?: never
          plan?: Json | null
          report?: Json | null
          school_id?: string
          source_sha256?: string | null
          status?: string
          undo_reason?: string | null
          undone_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "import_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "import_runs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_devices: {
        Row: {
          id: string
          last_ip: unknown
          last_seen_at: string | null
          name: string
          paired_at: string
          paired_by: string | null
          pin_fails: number
          pin_locked_until: string | null
          revoked_at: string | null
          room_id: string
          school_id: string
          secret: string
          token_hash: string
          unlock_hash: string | null
          unlocked_until: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_ip?: unknown
          last_seen_at?: string | null
          name: string
          paired_at?: string
          paired_by?: string | null
          pin_fails?: number
          pin_locked_until?: string | null
          revoked_at?: string | null
          room_id: string
          school_id: string
          secret?: string
          token_hash: string
          unlock_hash?: string | null
          unlocked_until?: string | null
        }
        Update: {
          id?: string
          last_ip?: unknown
          last_seen_at?: string | null
          name?: string
          paired_at?: string
          paired_by?: string | null
          pin_fails?: number
          pin_locked_until?: string | null
          revoked_at?: string | null
          room_id?: string
          school_id?: string
          secret?: string
          token_hash?: string
          unlock_hash?: string | null
          unlocked_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_devices_paired_by_fkey"
            columns: ["paired_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_devices_paired_by_fkey"
            columns: ["paired_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "kiosk_devices_paired_by_fkey"
            columns: ["paired_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "kiosk_devices_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_devices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_pairings: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string
          name: string
          room_id: string
          school_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          name: string
          room_id: string
          school_id: string
          used_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          name?: string
          room_id?: string
          school_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_pairings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_pairings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "kiosk_pairings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "kiosk_pairings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_pairings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_secrets: {
        Row: {
          pin_hash: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          pin_hash?: string | null
          school_id: string
        }
        Update: {
          pin_hash?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_secrets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      location_presets: {
        Row: {
          created_at: string
          id: string
          location: string
          match: string
          position: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location: string
          match: string
          position?: number
          school_id: string
        }
        Update: {
          created_at?: string
          id?: string
          location?: string
          match?: string
          position?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_presets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          auth_user_id: string
          created_at: string
          person_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          created_at?: string
          person_id: string
          school_id: string
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          person_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "memberships_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id", "school_id"]
          },
          {
            foreignKeyName: "memberships_person_id_school_id_fkey"
            columns: ["person_id", "school_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id", "school_id"]
          },
          {
            foreignKeyName: "memberships_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      officer_actions: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          detail: NonNullable<Json>
          id: string
          person_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          shift_id: string
          signup_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          person_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          shift_id: string
          signup_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          person_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          shift_id?: string
          signup_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "officer_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "officer_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "officer_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "officer_actions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "officer_actions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "officer_actions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "officer_actions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "officer_actions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "officer_actions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "officer_actions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "officer_actions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "officer_actions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "officer_actions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "officer_actions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "officer_actions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "officer_actions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      outbound_messages: {
        Row: {
          attempts: number
          body: string
          claimed_at: string | null
          created_at: string
          created_by: string | null
          error: string | null
          expires_at: string | null
          id: string
          kind: string
          person_id: string
          provider_id: string | null
          school_id: string
          send_after: string
          sent_at: string | null
          shift_id: string | null
          signup_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          claimed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          expires_at?: string | null
          id?: string
          kind: string
          person_id: string
          provider_id?: string | null
          school_id: string
          send_after?: string
          sent_at?: string | null
          shift_id?: string | null
          signup_id?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          body?: string
          claimed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          expires_at?: string | null
          id?: string
          kind?: string
          person_id?: string
          provider_id?: string | null
          school_id?: string
          send_after?: string
          sent_at?: string | null
          shift_id?: string | null
          signup_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "outbound_messages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outbound_messages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "outbound_messages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "outbound_messages_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outbound_messages_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "outbound_messages_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "outbound_messages_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outbound_messages_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "outbound_messages_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outbound_messages_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "outbound_messages_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "outbound_messages_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "outbound_messages_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_scans: {
        Row: {
          batch_id: string | null
          id: string
          model: string | null
          month: string
          scanned_at: string
          scanned_by: string
          school_id: string
          shift_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          id?: string
          model?: string | null
          month: string
          scanned_at?: string
          scanned_by: string
          school_id: string
          shift_id?: string | null
          status?: string
        }
        Update: {
          batch_id?: string | null
          id?: string
          model?: string | null
          month?: string
          scanned_at?: string
          scanned_by?: string
          school_id?: string
          shift_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_scans_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paper_scans_scanned_by_fkey"
            columns: ["scanned_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paper_scans_scanned_by_fkey"
            columns: ["scanned_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "paper_scans_scanned_by_fkey"
            columns: ["scanned_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "paper_scans_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paper_scans_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "paper_scans_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      pass_seeds: {
        Row: {
          person_id: string
          seed: string
        }
        ComputedFields: never
        Insert: {
          person_id: string
          seed?: string
        }
        Update: {
          person_id?: string
          seed?: string
        }
        Relationships: [
          {
            foreignKeyName: "pass_seeds_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pass_seeds_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "pass_seeds_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      people: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          email: string
          full_name: string
          grade?: number | null
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          is_admin?: boolean
          is_officer?: boolean
          officer_by?: string | null
          officer_since?: string | null
          role: string
          school_id: string
          status?: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          email?: string
          full_name?: string
          grade?: number | null
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          is_admin?: boolean
          is_officer?: boolean
          officer_by?: string | null
          officer_since?: string | null
          role?: string
          school_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_import_run_id_fkey"
            columns: ["import_run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_officer_by_fkey"
            columns: ["officer_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_officer_by_fkey"
            columns: ["officer_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "people_officer_by_fkey"
            columns: ["officer_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "people_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      person_sms: {
        Row: {
          person_id: string
          phone: string
          phone_confirmed_at: string | null
          sms_consent_version: string | null
          sms_opt_in_at: string | null
          sms_opt_in_source: string | null
          sms_opt_out_at: string | null
          sms_opt_out_source: string | null
        }
        ComputedFields: never
        Insert: {
          person_id: string
          phone: string
          phone_confirmed_at?: string | null
          sms_consent_version?: string | null
          sms_opt_in_at?: string | null
          sms_opt_in_source?: string | null
          sms_opt_out_at?: string | null
          sms_opt_out_source?: string | null
        }
        Update: {
          person_id?: string
          phone?: string
          phone_confirmed_at?: string | null
          sms_consent_version?: string | null
          sms_opt_in_at?: string | null
          sms_opt_in_source?: string | null
          sms_opt_out_at?: string | null
          sms_opt_out_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_sms_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_sms_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "person_sms_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          person_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          person_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          person_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "push_subscriptions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      reminder_sends: {
        Row: {
          kind: string
          sent_at: string
          signup_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          sent_at?: string
          signup_id: string
        }
        Update: {
          kind?: string
          sent_at?: string
          signup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_sends_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "reminder_sends_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "reminder_sends_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "reminder_sends_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      room_posters: {
        Row: {
          code: string
          created_at: string
          room_id: string
          term_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          room_id: string
          term_id: string
        }
        Update: {
          code?: string
          created_at?: string
          room_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_posters_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_posters_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["term_id"]
          },
          {
            foreignKeyName: "room_posters_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          aliases: string[]
          archived_at: string | null
          created_at: string
          id: string
          name: string
          network_hint: boolean
          school_id: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          network_hint?: boolean
          school_id: string
        }
        Update: {
          aliases?: string[]
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          network_hint?: boolean
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      scan_attempts: {
        Row: {
          at: string
          device_cookie: string | null
          error: string | null
          id: number
          ip: unknown
          kind: string
          ok: boolean
          person_id: string | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          device_cookie?: string | null
          error?: string | null
          id?: never
          ip?: unknown
          kind: string
          ok: boolean
          person_id?: string | null
        }
        Update: {
          at?: string
          device_cookie?: string | null
          error?: string | null
          id?: never
          ip?: unknown
          kind?: string
          ok?: boolean
          person_id?: string | null
        }
        Relationships: []
      }
      scan_tickets: {
        Row: {
          device_cookie: string | null
          device_id: string | null
          expires_at: string
          id: string
          ip: unknown
          method: string
          redeemed_at: string | null
          redeemed_by: string | null
          result: Json | null
          room_id: string | null
          scanned_at: string
          school_id: string
          shift_id: string | null
          ua: string | null
        }
        ComputedFields: never
        Insert: {
          device_cookie?: string | null
          device_id?: string | null
          expires_at?: string
          id?: string
          ip?: unknown
          method: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          result?: Json | null
          room_id?: string | null
          scanned_at?: string
          school_id: string
          shift_id?: string | null
          ua?: string | null
        }
        Update: {
          device_cookie?: string | null
          device_id?: string | null
          expires_at?: string
          id?: string
          ip?: unknown
          method?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          result?: Json | null
          room_id?: string | null
          scanned_at?: string
          school_id?: string
          shift_id?: string | null
          ua?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scan_tickets_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "kiosk_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_tickets_redeemed_by_fkey"
            columns: ["redeemed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_tickets_redeemed_by_fkey"
            columns: ["redeemed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "scan_tickets_redeemed_by_fkey"
            columns: ["redeemed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "scan_tickets_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_tickets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_tickets_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "scan_tickets_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_batches: {
        Row: {
          actor: string
          created_at: string
          id: string
          kind: string
          quiet: boolean
          result: Json | null
          school_id: string
          undone_at: string | null
          undone_by: string | null
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          id: string
          kind: string
          quiet?: boolean
          result?: Json | null
          school_id: string
          undone_at?: string | null
          undone_by?: string | null
        }
        Update: {
          actor?: string
          created_at?: string
          id?: string
          kind?: string
          quiet?: boolean
          result?: Json | null
          school_id?: string
          undone_at?: string | null
          undone_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_batches_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_batches_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "schedule_batches_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "schedule_batches_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_batches_undone_by_fkey"
            columns: ["undone_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_batches_undone_by_fkey"
            columns: ["undone_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "schedule_batches_undone_by_fkey"
            columns: ["undone_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      schedule_edits: {
        Row: {
          account_code: string | null
          actor: string
          after: Json | null
          batch_id: string
          before: Json | null
          created_at: string
          id: number
          op: string
          school_id: string
          shift_id: string
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_code?: string | null
          actor: string
          after?: Json | null
          batch_id: string
          before?: Json | null
          created_at?: string
          id?: never
          op: string
          school_id: string
          shift_id: string
          undone_at?: string | null
        }
        Update: {
          account_code?: string | null
          actor?: string
          after?: Json | null
          batch_id?: string
          before?: Json | null
          created_at?: string
          id?: never
          op?: string
          school_id?: string
          shift_id?: string
          undone_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_edits_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_edits_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "schedule_edits_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "schedule_edits_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "schedule_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_edits_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          bell_schedule: NonNullable<Json>
          branding: NonNullable<Json>
          checkin_opens_minutes: number
          created_at: string
          grades: number[]
          hours_goal: number
          id: string
          minimum_day_end: string | null
          minimum_days: string[]
          name: string
          network_cidrs: unknown[]
          no_school_dates: string[]
          promotion_cutoff_minutes: number
          reminder_hour: number
          settings: NonNullable<Json>
          slug: string
          staff_domains: string[]
          student_domains: string[]
          student_email_shape: string | null
          timezone: string
        }
        ComputedFields: never
        Insert: {
          bell_schedule?: NonNullable<Json>
          branding?: NonNullable<Json>
          checkin_opens_minutes?: number
          created_at?: string
          grades?: number[]
          hours_goal?: number
          id?: string
          minimum_day_end?: string | null
          minimum_days?: string[]
          name: string
          network_cidrs?: unknown[]
          no_school_dates?: string[]
          promotion_cutoff_minutes?: number
          reminder_hour?: number
          settings?: NonNullable<Json>
          slug: string
          staff_domains?: string[]
          student_domains?: string[]
          student_email_shape?: string | null
          timezone?: string
        }
        Update: {
          bell_schedule?: NonNullable<Json>
          branding?: NonNullable<Json>
          checkin_opens_minutes?: number
          created_at?: string
          grades?: number[]
          hours_goal?: number
          id?: string
          minimum_day_end?: string | null
          minimum_days?: string[]
          name?: string
          network_cidrs?: unknown[]
          no_school_dates?: string[]
          promotion_cutoff_minutes?: number
          reminder_hour?: number
          settings?: NonNullable<Json>
          slug?: string
          staff_domains?: string[]
          student_domains?: string[]
          student_email_shape?: string | null
          timezone?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attention_cleared_at?: string | null
          attention_cleared_by?: string | null
          attention_reasons?: string[]
          auto_closed?: boolean
          checked_in_at: string
          checked_out_at?: string | null
          claimed_out_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          method: string
          needs_attention?: never
          person_id: string
          scan_ticket_id?: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at?: string
        }
        Update: {
          attention_cleared_at?: string | null
          attention_cleared_by?: string | null
          attention_reasons?: string[]
          auto_closed?: boolean
          checked_in_at?: string
          checked_out_at?: string | null
          claimed_out_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          method?: string
          needs_attention?: never
          person_id?: string
          scan_ticket_id?: string | null
          school_id?: string
          shift_id?: string
          signup_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_attention_cleared_by_fkey"
            columns: ["attention_cleared_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_attention_cleared_by_fkey"
            columns: ["attention_cleared_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "sessions_attention_cleared_by_fkey"
            columns: ["attention_cleared_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "sessions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "sessions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "sessions_scan_ticket_id_fkey"
            columns: ["scan_ticket_id"]
            isOneToOne: false
            referencedRelation: "scan_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "sessions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "sessions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "sessions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "sessions_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      settings_changes: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          key: string
          new: Json | null
          old: Json | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          key: string
          new?: Json | null
          old?: Json | null
          school_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          key?: string
          new?: Json | null
          old?: Json | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "settings_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settings_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "settings_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "settings_changes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_secrets: {
        Row: {
          kiosk_secret: string
          poster_code: string
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          kiosk_secret?: string
          poster_code?: string
          shift_id: string
        }
        Update: {
          kiosk_secret?: string
          poster_code?: string
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_secrets_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: true
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "shift_secrets_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: true
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_templates: {
        Row: {
          created_at: string
          created_by: string | null
          defaults: NonNullable<Json>
          id: string
          name: string
          roles: NonNullable<Json>
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          defaults?: NonNullable<Json>
          id?: string
          name: string
          roles: NonNullable<Json>
          school_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          defaults?: NonNullable<Json>
          id?: string
          name?: string
          roles?: NonNullable<Json>
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "shift_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "shift_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          account_code: string | null
          audience: string
          cancel_reason: string | null
          cancelled_at: string | null
          capacity: number
          close_minutes_before: number
          closed_at: string | null
          closed_by: string | null
          confirmed_count: number
          created_at: string
          ends_at: string
          event_id: string
          fixed_hours: number | null
          grades: number[] | null
          id: string
          import_key: string | null
          import_run_id: string | null
          location: string | null
          pay: string
          position: number
          publish_at: string | null
          qr_enabled: boolean
          role_name: string | null
          room_id: string | null
          school_id: string
          series_id: string | null
          starts_at: string
          updated_at: string
          waitlist_count: number
        }
        ComputedFields: never
        Insert: {
          account_code?: string | null
          audience?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          capacity: number
          close_minutes_before?: number
          closed_at?: string | null
          closed_by?: string | null
          confirmed_count?: number
          created_at?: string
          ends_at: string
          event_id: string
          fixed_hours?: number | null
          grades?: number[] | null
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          location?: string | null
          pay?: string
          position?: number
          publish_at?: string | null
          qr_enabled?: boolean
          role_name?: string | null
          room_id?: string | null
          school_id: string
          series_id?: string | null
          starts_at: string
          updated_at?: string
          waitlist_count?: number
        }
        Update: {
          account_code?: string | null
          audience?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          capacity?: number
          close_minutes_before?: number
          closed_at?: string | null
          closed_by?: string | null
          confirmed_count?: number
          created_at?: string
          ends_at?: string
          event_id?: string
          fixed_hours?: number | null
          grades?: number[] | null
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          location?: string | null
          pay?: string
          position?: number
          publish_at?: string | null
          qr_enabled?: boolean
          role_name?: string | null
          room_id?: string | null
          school_id?: string
          series_id?: string | null
          starts_at?: string
          updated_at?: string
          waitlist_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "shifts_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "shifts_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "shifts_event_id_school_id_fkey"
            columns: ["event_id", "school_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "shifts_import_run_id_fkey"
            columns: ["import_run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_room_fk"
            columns: ["room_id", "school_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      sign_in_attempts: {
        Row: {
          at: string
          email: string
          id: number
          ip_hash: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          email: string
          id?: never
          ip_hash: string
          kind: string
        }
        Update: {
          at?: string
          email?: string
          id?: never
          ip_hash?: string
          kind?: string
        }
        Relationships: []
      }
      signups: {
        Row: {
          cancelled_at: string | null
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          clash_flagged_at?: string | null
          club?: string | null
          created_at?: string
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          note?: string | null
          overlap_override_by?: string | null
          overlap_override_reason?: string | null
          person_id: string
          promoted_at?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          request_id?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          seq?: never
          shift_id: string
          slot: string
          state?: string
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          clash_flagged_at?: string | null
          club?: string | null
          created_at?: string
          id?: string
          import_key?: string | null
          import_run_id?: string | null
          note?: string | null
          overlap_override_by?: string | null
          overlap_override_reason?: string | null
          person_id?: string
          promoted_at?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          request_id?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          seq?: never
          shift_id?: string
          slot?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "signups_import_run_id_fkey"
            columns: ["import_run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_overlap_override_by_fkey"
            columns: ["overlap_override_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_overlap_override_by_fkey"
            columns: ["overlap_override_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_overlap_override_by_fkey"
            columns: ["overlap_override_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_codes: {
        Row: {
          code_hash: string
          expires_at: string
          person_id: string
          phone: string
          sent_at: string
          tries: number
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          expires_at: string
          person_id: string
          phone: string
          sent_at?: string
          tries?: number
        }
        Update: {
          code_hash?: string
          expires_at?: string
          person_id?: string
          phone?: string
          sent_at?: string
          tries?: number
        }
        Relationships: [
          {
            foreignKeyName: "sms_codes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_codes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "sms_codes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
        ]
      }
      staff_alerts: {
        Row: {
          created_at: string
          id: string
          kind: string
          person_id: string
          reason: string
          school_id: string
          seen_at: string | null
          seen_by: string | null
          shift_id: string
          signup_id: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          person_id: string
          reason: string
          school_id: string
          seen_at?: string | null
          seen_by?: string | null
          shift_id: string
          signup_id: string
          withdrawn_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          person_id?: string
          reason?: string
          school_id?: string
          seen_at?: string | null
          seen_by?: string | null
          shift_id?: string
          signup_id?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_alerts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_alerts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "staff_alerts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "staff_alerts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_alerts_seen_by_fkey"
            columns: ["seen_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_alerts_seen_by_fkey"
            columns: ["seen_by"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "staff_alerts_seen_by_fkey"
            columns: ["seen_by"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "staff_alerts_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "staff_alerts_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_alerts_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "staff_alerts_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_a"]
          },
          {
            foreignKeyName: "staff_alerts_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signup_clashes"
            referencedColumns: ["signup_b"]
          },
          {
            foreignKeyName: "staff_alerts_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      terms: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          name: string
          school_id: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          name: string
          school_id: string
          starts_on: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          school_id?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "terms_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      my_shift_outcomes: {
        Row: {
          can_dispute: boolean | null
          checked_in_at: string | null
          checked_out_at: string | null
          dispute_id: string | null
          dispute_status: string | null
          ends_at: string | null
          hours_credited: number | null
          location: string | null
          outcome: string | null
          review_status: string | null
          shift_id: string | null
          signup_id: string | null
          slot: string | null
          starts_at: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      person_hours: {
        Row: {
          full_name: string | null
          grade: number | null
          hours: number | null
          person_id: string | null
          school_id: string | null
          term_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "people_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      person_term_hours: {
        Row: {
          hours: number | null
          person_id: string | null
          school_id: string | null
          term_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "people_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      recent_locations: {
        Row: {
          last_used: string | null
          location: string | null
          school_id: string | null
          title: string | null
          uses: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_clashes: {
        Row: {
          flagged_at: string | null
          full_name: string | null
          person_id: string | null
          shift_a: string | null
          shift_b: string | null
          signup_a: string | null
          signup_b: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "person_term_hours"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_a"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_b"]
            isOneToOne: false
            referencedRelation: "my_shift_outcomes"
            referencedColumns: ["shift_id"]
          },
          {
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_a"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_b"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _access_log: {
        Args: {
          p_action: string
          p_actor: string
          p_detail?: Json
          p_grant?: string
          p_school: string
          p_target: string
        }
        Returns: undefined
      }
      _add_signup: {
        Args: {
          p_actor: string
          p_override: boolean
          p_person_id: string
          p_reason: string
          p_shift_id: string
        }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _batch_close: {
        Args: { p_applied: number; p_id: string; p_skipped: Json }
        Returns: Json
      }
      _batch_ids: { Args: { p_ids: string[] }; Returns: string[] }
      _batch_open: {
        Args: {
          p_actor: string
          p_id: string
          p_kind: string
          p_school: string
        }
        Returns: Json
      }
      _canvas_batch_view: { Args: { p_batch: string }; Returns: Json }
      _canvas_enqueue_term: {
        Args: { p_assignment: string; p_zeros?: boolean }
        Returns: undefined
      }
      _canvas_fingerprint: { Args: { p_assignment: string }; Returns: string }
      _canvas_recompute: {
        Args: { p_assignment: string; p_person: string; p_zeros?: boolean }
        Returns: undefined
      }
      _clear_attention: {
        Args: { p_actor: string; p_signup_id: string }
        Returns: undefined
      }
      _code_for: {
        Args: { p_secret: string; p_window: number }
        Returns: string
      }
      _code_method: {
        Args: { p_code: string; p_shift_id: string }
        Returns: string
      }
      _credit_signup: {
        Args: { p_actor: string; p_signup_id: string }
        Returns: number
      }
      _curve_personal_target: {
        Args: {
          p_end: string
          p_enrolled: string
          p_in_median: boolean
          p_start: string
          p_target: number
        }
        Returns: number
      }
      _curve_roster: {
        Args: { p_assignment: string; p_person?: string }
        Returns: {
          canvas_user_id: number
          enrolled_on: string
          grant_hours: number
          hours: number
          in_median: boolean
          left_course: boolean
          linked: boolean
          pending_hours: number
          person_id: string
          shift_hours: number
        }[]
      }
      _curve_score: {
        Args: { p_assignment: string; p_person: string }
        Returns: Record<string, unknown>
      }
      _curve_state: {
        Args: { p_assignment: string }
        Returns: Record<string, unknown>
      }
      _device_by_token: {
        Args: { p_token: string }
        Returns: {
          id: string
          last_ip: unknown
          last_seen_at: string | null
          name: string
          paired_at: string
          paired_by: string | null
          pin_fails: number
          pin_locked_until: string | null
          revoked_at: string | null
          room_id: string
          school_id: string
          secret: string
          token_hash: string
          unlock_hash: string | null
          unlocked_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "kiosk_devices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _display_name: { Args: { p_name: string }; Returns: string }
      _door_actor: {
        Args: { p_shift_id: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _door_actor_late: {
        Args: { p_shift_id: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _door_log: {
        Args: {
          p_action: string
          p_actor: Omit<
            Database["public"]["Tables"]["people"]["Row"],
            Database["public"]["Tables"]["people"]["ComputedFields"]
          >
          p_detail?: Json
          p_person: string
          p_shift: string
          p_signup: string
        }
        Returns: undefined
      }
      _door_pin: {
        Args: { p_person: string; p_pin: string; p_school: string }
        Returns: string
      }
      _enqueue_shift_changed: {
        Args: { p_shift_id: string }
        Returns: undefined
      }
      _enqueue_sms: {
        Args: {
          p_at?: string
          p_body: string
          p_by?: string
          p_expires: string
          p_kind: string
          p_person: string
          p_shift: string
          p_signup: string
        }
        Returns: boolean
      }
      _err: { Args: { p_code: string; p_extra?: Json }; Returns: Json }
      _freeze_curve: {
        Args: { p_assignment: string; p_reason: string }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          canvas_group_id: number | null
          created_at: string
          created_by: string | null
          due_at: string | null
          freeze_reason: string | null
          frozen_at: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          synced_fingerprint: string | null
          target_ceiling: number
          target_floor: number
          target_hours: number | null
          term_id: string
        }
        SetofOptions: {
          from: "*"
          to: "canvas_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _grant_covers: {
        Args: {
          e: Omit<
            Database["public"]["Tables"]["events"]["Row"],
            Database["public"]["Tables"]["events"]["ComputedFields"]
          >
          g: Omit<
            Database["public"]["Tables"]["access_grants"]["Row"],
            Database["public"]["Tables"]["access_grants"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _grant_live: {
        Args: {
          g: Omit<
            Database["public"]["Tables"]["access_grants"]["Row"],
            Database["public"]["Tables"]["access_grants"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _has_clash: { Args: { p_signup_id: string }; Returns: boolean }
      _import_allowed: { Args: { p_school: string }; Returns: boolean }
      _import_blockers: { Args: { p_run: string }; Returns: Json }
      _import_lock_due: { Args: Record<PropertyKey, never>; Returns: number }
      _in_send_window: { Args: { p_school: string }; Returns: boolean }
      _ip_on_network: {
        Args: { p_ip: unknown; p_school: string }
        Returns: boolean
      }
      _kiosk_unlocked: {
        Args: { p_nonce: string; p_token: string }
        Returns: {
          id: string
          last_ip: unknown
          last_seen_at: string | null
          name: string
          paired_at: string
          paired_by: string | null
          pin_fails: number
          pin_locked_until: string | null
          revoked_at: string | null
          room_id: string
          school_id: string
          secret: string
          token_hash: string
          unlock_hash: string | null
          unlocked_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "kiosk_devices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _live_shifts: {
        Args: {
          p_at: string
          p_room: string
          p_school: string
          p_shift: string
        }
        Returns: {
          account_code: string | null
          audience: string
          cancel_reason: string | null
          cancelled_at: string | null
          capacity: number
          close_minutes_before: number
          closed_at: string | null
          closed_by: string | null
          confirmed_count: number
          created_at: string
          ends_at: string
          event_id: string
          fixed_hours: number | null
          grades: number[] | null
          id: string
          import_key: string | null
          import_run_id: string | null
          location: string | null
          pay: string
          position: number
          publish_at: string | null
          qr_enabled: boolean
          role_name: string | null
          room_id: string | null
          school_id: string
          series_id: string | null
          starts_at: string
          updated_at: string
          waitlist_count: number
        }[]
        SetofOptions: {
          from: "*"
          to: "shifts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      _me_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _next_send_at: { Args: { p_at: string; p_tz: string }; Returns: string }
      _paper_left: { Args: { p_school: string }; Returns: number }
      _paper_month: {
        Args: { p_at: string; p_school: string }
        Returns: string
      }
      _random_token: { Args: { p_bytes: number }; Returns: string }
      _refresh_clash: { Args: { p_signup_id: string }; Returns: undefined }
      _remove_signup: {
        Args: { p_actor: string; p_reason: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _review_signup: {
        Args: { p_actor: string; p_present: boolean; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _role: {
        Args: {
          p_aud?: string
          p_from: number
          p_name: string
          p_pay?: string
          p_qty: number
          p_to: number
        }
        Returns: Json
      }
      _room_name: { Args: { p_shift_id: string }; Returns: string }
      _room_of_shift: { Args: { p_shift_id: string }; Returns: string }
      _room_poster: { Args: { p_room_id: string }; Returns: string }
      _scan_core: {
        Args: {
          p_at: string
          p_device_id: string
          p_force: boolean
          p_method: string
          p_person: Omit<
            Database["public"]["Tables"]["people"]["Row"],
            Database["public"]["Tables"]["people"]["ComputedFields"]
          >
          p_reasons: string[]
          p_room: string
          p_shift: string
          p_ticket: string
        }
        Returns: Json
      }
      _scan_result: {
        Args: {
          p_from_shift?: string
          p_person: Omit<
            Database["public"]["Tables"]["people"]["Row"],
            Database["public"]["Tables"]["people"]["ComputedFields"]
          >
          p_session: Omit<
            Database["public"]["Tables"]["sessions"]["Row"],
            Database["public"]["Tables"]["sessions"]["ComputedFields"]
          >
          p_status: string
        }
        Returns: Json
      }
      _sched_actor: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _sched_dates: {
        Args: { p_dates: string[]; p_per: number }
        Returns: string[]
      }
      _sched_open: {
        Args: {
          p_actor: string
          p_id: string
          p_kind: string
          p_school: string
        }
        Returns: Json
      }
      _sched_same: { Args: { a: Json; b: Json }; Returns: boolean }
      _sched_snap: {
        Args: {
          p_title: string
          s: Omit<
            Database["public"]["Tables"]["shifts"]["Row"],
            Database["public"]["Tables"]["shifts"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      _seed_location_presets: { Args: { p_school: string }; Returns: undefined }
      _seed_templates: { Args: { p_school: string }; Returns: undefined }
      _send_after: { Args: { p_school: string }; Returns: string }
      _setting_spec: {
        Args: { p_key: string }
        Returns: {
          col: string
          dflt: Json
          hi: number
          key: string
          kind: string
          lo: number
          opts: string[]
          storage: string
        }[]
      }
      _shift_json: { Args: { p_shift_id: string }; Returns: Json }
      _sms_body: {
        Args: {
          p_end: string
          p_kind: string
          p_place: string
          p_start: string
          p_title: string
          p_tz: string
        }
        Returns: string
      }
      _sms_clean: { Args: { p_max: number; p_text: string }; Returns: string }
      _staff_drop_cutoff: { Args: { p_school: string }; Returns: string }
      _staff_late: {
        Args: {
          p_row: Omit<
            Database["public"]["Tables"]["signups"]["Row"],
            Database["public"]["Tables"]["signups"]["ComputedFields"]
          >
          s: Omit<
            Database["public"]["Tables"]["shifts"]["Row"],
            Database["public"]["Tables"]["shifts"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _sync_officer: { Args: { p_person: string }; Returns: undefined }
      _term_end: { Args: { p_school: string }; Returns: string }
      _term_hours: { Args: { p_person: string }; Returns: number }
      _token_hash: { Args: { p_token: string }; Returns: string }
      _weekdays: { Args: { p_from: string; p_to: string }; Returns: number }
      accept_leave_time: { Args: { p_session_id: string }; Returns: number }
      adjust_hours: {
        Args: { p_hours: number; p_person_id: string; p_reason: string }
        Returns: {
          account_code: string | null
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
          import_key: string | null
          import_run_id: string | null
          kind: string
          pay: string
          person_id: string
          reason: string
          request_id: string | null
          school_id: string
          signup_id: string | null
          term_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "hours_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      answer_leave_time: {
        Args: { p_at: string; p_session_id: string }
        Returns: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      bulk_add_hours: {
        Args: {
          p_account_code?: string
          p_batch_id: string
          p_effective_on?: string
          p_hours: number
          p_kind?: string
          p_pay?: string
          p_person_ids: string[]
          p_reason: string
        }
        Returns: Json
      }
      bulk_add_to_shift: {
        Args: {
          p_batch_id: string
          p_override?: boolean
          p_person_ids: string[]
          p_reason?: string
          p_shift_id: string
        }
        Returns: Json
      }
      bulk_remove: {
        Args: { p_batch_id: string; p_reason: string; p_signup_ids: string[] }
        Returns: Json
      }
      bulk_review: {
        Args: {
          p_batch_id: string
          p_include_flagged?: boolean
          p_present: boolean
          p_signup_ids: string[]
        }
        Returns: Json
      }
      can: { Args: { p_cap: string; p_event?: string }; Returns: boolean }
      can_person: {
        Args: { p_cap: string; p_person: string }
        Returns: boolean
      }
      cancel_shift: {
        Args: {
          p_batch_id: string
          p_credit_present?: boolean
          p_reason: string
          p_shift_id: string
        }
        Returns: Json
      }
      cancel_signup: {
        Args: { p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      canvas_points: {
        Args: { p_goal: number; p_hours: number; p_points?: number }
        Returns: number
      }
      canvas_resync: { Args: Record<PropertyKey, never>; Returns: number }
      check_in: {
        Args: { p_code: string; p_device_id?: string; p_shift_id: string }
        Returns: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_out: {
        Args: { p_code: string; p_shift_id: string }
        Returns: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_canvas_pushes: {
        Args: { p_limit?: number }
        Returns: {
          batch_id: string
          canvas_assignment_id: number
          canvas_course_id: number
          canvas_user_id: number
          excused: boolean
          push_id: string
          score: number
        }[]
      }
      claim_messages: {
        Args: { p_limit?: number; p_now?: string }
        Returns: {
          body: string
          id: string
          phone: string
        }[]
      }
      claim_person: {
        Args: { p_school_id?: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      clear_canvas_override: {
        Args: { p_assignment: string; p_person: string }
        Returns: undefined
      }
      close_stale_sessions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      confirm_canvas_batch: {
        Args: {
          p_batch: string
          p_current: Json
          p_persons?: string[]
          p_teacher: string
        }
        Returns: {
          assignment_id: string
          before: NonNullable<Json>
          canvas_progress_id: string | null
          confirmed_at: string | null
          counts: NonNullable<Json>
          created_at: string
          created_by: string
          finished_at: string | null
          id: string
          items: NonNullable<Json>
          school_id: string
          send_after: string | null
          status: string
          target_hours: number
          target_state: NonNullable<Json>
          undo_of: string | null
          undone_at: string | null
          unlinked: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "canvas_push_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_phone_code: { Args: { p_code: string }; Returns: undefined }
      confirm_sms_phone: { Args: { p_person_id: string }; Returns: undefined }
      copy_shifts_to_dates: {
        Args: { p_batch_id: string; p_dates: string[]; p_shift_ids: string[] }
        Returns: Json
      }
      create_kiosk_pairing: {
        Args: { p_name: string; p_room_id: string }
        Returns: Json
      }
      create_night: {
        Args: {
          p_batch_id: string
          p_credit_rule?: string
          p_date: string
          p_location: string
          p_roles: Json
          p_title: string
          p_until?: string
          p_weekdays?: number[]
        }
        Returns: Json
      }
      create_on_dates: {
        Args: {
          p_batch_id: string
          p_credit_rule?: string
          p_dates: string[]
          p_location: string
          p_roles: Json
          p_tag?: string
          p_title: string
        }
        Returns: Json
      }
      current_person_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_school_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_term_id: { Args: Record<PropertyKey, never>; Returns: string }
      curve_points: {
        Args: { p_hours: number; p_points?: number; p_target: number }
        Returns: number
      }
      curve_score: {
        Args: { p_assignment: string; p_person: string }
        Returns: number
      }
      curve_state: { Args: { p_assignment: string }; Returns: Json }
      curve_target: { Args: { p_assignment: string }; Returns: number }
      decide_checkout_proposal: {
        Args: { p_apply: boolean; p_id: string }
        Returns: undefined
      }
      delete_empty_shifts: {
        Args: { p_batch_id: string; p_shift_ids: string[] }
        Returns: Json
      }
      delete_person: { Args: { p_dry_run?: boolean; p_id: string }; Returns: Json }
      dispute_signup: {
        Args: { p_note?: string; p_signup_id: string }
        Returns: {
          created_at: string
          description: string
          hours: number
          id: string
          person_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          signup_id: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hours_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      door_add_walk_in: {
        Args: { p_person_id: string; p_shift_id: string }
        Returns: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      door_check_in: {
        Args: { p_person_id: string; p_shift_id: string }
        Returns: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      door_check_in_name: {
        Args: { p_person_id: string; p_pin: string; p_shift_id: string }
        Returns: Json
      }
      door_give_spot: {
        Args: { p_from_signup_id: string; p_to_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      door_roster: {
        Args: { p_shift_id: string }
        Returns: {
          checked_in_at: string
          checked_out_at: string
          full_name: string
          grade: number
          needs_attention: boolean
          person_id: string
          review_status: string
          signup_id: string
          slot: string
        }[]
      }
      door_scan: {
        Args: {
          p_item_id?: string
          p_pass_token: string
          p_scanned_at?: string
          p_shift_id: string
        }
        Returns: Json
      }
      door_search: {
        Args: { p_query: string; p_shift_id: string }
        Returns: {
          checked_in_at: string
          full_name: string
          grade: number
          person_id: string
          signup_id: string
          slot: string
        }[]
      }
      door_sync: { Args: { p_items: Json }; Returns: Json }
      door_type_name: {
        Args: { p_pin: string; p_query: string; p_shift_id: string }
        Returns: Json
      }
      duplicate_event: {
        Args: {
          p_batch_id: string
          p_date: string
          p_event_id: string
          p_start?: string
        }
        Returns: Json
      }
      edit_shifts: {
        Args: { p_batch_id: string; p_items: Json; p_quiet?: boolean }
        Returns: Json
      }
      enqueue_checkout_asks: { Args: { p_now?: string }; Returns: number }
      enqueue_reminders: { Args: { p_now?: string }; Returns: number }
      finish_canvas_batch: {
        Args: { p_batch: string; p_results: Json }
        Returns: {
          assignment_id: string
          before: NonNullable<Json>
          canvas_progress_id: string | null
          confirmed_at: string | null
          counts: NonNullable<Json>
          created_at: string
          created_by: string
          finished_at: string | null
          id: string
          items: NonNullable<Json>
          school_id: string
          send_after: string | null
          status: string
          target_hours: number
          target_state: NonNullable<Json>
          undo_of: string | null
          undone_at: string | null
          unlinked: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "canvas_push_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_message: {
        Args: {
          p_error?: string
          p_id: string
          p_ok: boolean
          p_provider_id?: string
        }
        Returns: undefined
      }
      freeze_curve: {
        Args: { p_assignment: string; p_reason?: string }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          canvas_group_id: number | null
          created_at: string
          created_by: string | null
          due_at: string | null
          freeze_reason: string | null
          frozen_at: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          synced_fingerprint: string | null
          target_ceiling: number
          target_floor: number
          target_hours: number | null
          term_id: string
        }
        SetofOptions: {
          from: "*"
          to: "canvas_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      front_page_shifts: {
        Args: { p_slug?: string }
        Returns: {
          id: string
          open_spots: number
          starts_at: string
          title: string
        }[]
      }
      generate_shifts: {
        Args: {
          p_capacity: number
          p_end: string
          p_event_id: string
          p_from: string
          p_start: string
          p_until: string
          p_weekdays: number[]
        }
        Returns: number
      }
      grant_access: {
        Args: {
          p_caps: string[]
          p_expires_at?: string
          p_person: string
          p_preset?: string
          p_scope_audience?: string
          p_scope_id?: string
          p_scope_kind: string
        }
        Returns: {
          capability: string
          expires_at: string | null
          granted_at: string
          granted_by: string
          id: string
          person_id: string
          preset: string | null
          restored_from: string | null
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          school_id: string
          scope_audience: string | null
          scope_id: string | null
          scope_kind: string
        }[]
        SetofOptions: {
          from: "*"
          to: "access_grants"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_webmail_domain: { Args: { p_domains: string[] }; Returns: boolean }
      hold_message: {
        Args: { p_error?: string; p_id: string }
        Returns: undefined
      }
      hours_account_codes: {
        Args: { p_person_id?: string }
        Returns: {
          account_code: string
          entry_id: string
        }[]
      }
      import_apply: { Args: { p_run: string }; Returns: Json }
      import_stage: {
        Args: { p_decisions: Json; p_plan?: Json; p_run: string }
        Returns: {
          applied_at: string | null
          created_at: string
          created_by: string | null
          decisions: NonNullable<Json>
          id: string
          kind: string
          locked_at: string | null
          number: number
          plan: Json | null
          report: Json | null
          school_id: string
          source_sha256: string | null
          status: string
          undo_reason: string | null
          undone_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "import_runs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_console: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_officer: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_teacher: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_webmail_domain: { Args: { p_domain: string }; Returns: boolean }
      kiosk_check_in_name: {
        Args: { p_nonce: string; p_person_id: string; p_token: string }
        Returns: Json
      }
      kiosk_codes: { Args: { p_shift_id: string }; Returns: Json }
      rotate_kiosk_code: { Args: { p_shift_id: string }; Returns: Json }
      set_kiosk_paused: { Args: { p_shift_id: string; p_paused: boolean }; Returns: Json }
      kiosk_code: {
        Args: { p_shift_id: string }
        Returns: {
          code: string
          expires_at: string
          seconds_left: number
          server_now: string
        }[]
      }
      kiosk_pin_is_set: { Args: Record<PropertyKey, never>; Returns: boolean }
      kiosk_poll: {
        Args: { p_ip?: unknown; p_since?: string; p_token: string }
        Returns: Json
      }
      kiosk_set_room: {
        Args: { p_nonce: string; p_room_id: string; p_token: string }
        Returns: Json
      }
      kiosk_type_name: {
        Args: { p_nonce: string; p_query: string; p_token: string }
        Returns: Json
      }
      kiosk_unlock: { Args: { p_pin: string; p_token: string }; Returns: Json }
      kiosk_unpair: {
        Args: { p_nonce: string; p_token: string }
        Returns: Json
      }
      leaderboard: {
        Args: { p_grade?: number }
        Returns: {
          full_name: string
          grade: number
          hours: number
          person_id: string
          rank: number
        }[]
      }
      link_canvas_user: {
        Args: {
          p_canvas_user_id: number
          p_enrolled_at?: string
          p_method: string
          p_person_id: string
        }
        Returns: undefined
      }
      lock_import: {
        Args: { p_run: string }
        Returns: {
          applied_at: string | null
          created_at: string
          created_by: string | null
          decisions: NonNullable<Json>
          id: string
          kind: string
          locked_at: string | null
          number: number
          plan: Json | null
          report: Json | null
          school_id: string
          source_sha256: string | null
          status: string
          undo_reason: string | null
          undone_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "import_runs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      log_expired_access: { Args: Record<PropertyKey, never>; Returns: number }
      mark_canvas_assignment_created: {
        Args: {
          p_canvas_assignment_id: number
          p_group_id?: number
          p_id: string
        }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          canvas_group_id: number | null
          created_at: string
          created_by: string | null
          due_at: string | null
          freeze_reason: string | null
          frozen_at: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          synced_fingerprint: string | null
          target_ceiling: number
          target_floor: number
          target_hours: number | null
          term_id: string
        }
        SetofOptions: {
          from: "*"
          to: "canvas_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      message_shift: {
        Args: { p_body: string; p_shift_id: string }
        Returns: number
      }
      my_events: { Args: { p_cap: string }; Returns: string[] }
      my_pass_seed: { Args: Record<PropertyKey, never>; Returns: string }
      my_school_flags: { Args: Record<PropertyKey, never>; Returns: Json }
      my_waitlist_positions: {
        Args: Record<PropertyKey, never>
        Returns: {
          place: number
          signup_id: string
        }[]
      }
      note_canvas_progress: {
        Args: { p_batch: string; p_progress: string }
        Returns: undefined
      }
      open_staff_shifts: {
        Args: { p_from: string; p_to: string }
        Returns: {
          capacity: number
          clash_title: string
          closed: boolean
          confirmed_count: number
          ends_at: string
          event_id: string
          event_title: string
          fixed_hours: number
          location: string
          mine_position: number
          mine_signup_id: string
          mine_slot: string
          pay: string
          role_name: string
          shift_id: string
          starts_at: string
          waitlist_count: number
        }[]
      }
      offboard_school: { Args: { p_dry_run?: boolean; p_id: string }; Returns: Json }
      pair_kiosk: { Args: { p_code: string; p_ip?: unknown }; Returns: Json }
      paper_confirm: {
        Args: { p_batch_id: string; p_rows: Json; p_scan_id: string }
        Returns: Json
      }
      paper_quota: { Args: Record<PropertyKey, never>; Returns: number }
      paper_scan_finish: {
        Args: { p_model?: string; p_ok: boolean; p_scan_id: string }
        Returns: number
      }
      paper_scan_start: { Args: { p_shift_id: string }; Returns: Json }
      plan_canvas_assignment: {
        Args: {
          p_course_id: number
          p_due_at?: string
          p_group_id?: number
          p_name: string
          p_term_id: string
        }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          canvas_group_id: number | null
          created_at: string
          created_by: string | null
          due_at: string | null
          freeze_reason: string | null
          frozen_at: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          synced_fingerprint: string | null
          target_ceiling: number
          target_floor: number
          target_hours: number | null
          term_id: string
        }
        SetofOptions: {
          from: "*"
          to: "canvas_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      poster_code: { Args: { p_shift_id: string }; Returns: string }
      preview_canvas_batch: {
        Args: {
          p_assignment: string
          p_batch: string
          p_canvas: Json
          p_teacher: string
        }
        Returns: Json
      }
      promote_signup: {
        Args: { p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      propose_checkout: {
        Args: {
          p_from: string
          p_leave_at: string
          p_message_id: string
          p_reply: string
        }
        Returns: string
      }
      purge_demo: { Args: { p_dry_run?: boolean }; Returns: Json }
      refresh_shift: { Args: { p_shift_id: string }; Returns: undefined }
      release_held_messages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      remove_signup: {
        Args: { p_reason: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_hours: {
        Args: { p_description: string; p_hours: number } | { p_description: string; p_hours: number; p_request_id: string }
        Returns: {
          client_request_id: string | null
          created_at: string
          description: string
          hours: number
          id: string
          person_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          signup_id: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hours_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_clash: {
        Args: { p_reason: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      restore_access: {
        Args: { p_grant_ids: string[] }
        Returns: {
          capability: string
          expires_at: string | null
          granted_at: string
          granted_by: string
          id: string
          person_id: string
          preset: string | null
          restored_from: string | null
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          school_id: string
          scope_audience: string | null
          scope_id: string | null
          scope_kind: string
        }[]
        SetofOptions: {
          from: "*"
          to: "access_grants"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      restore_kiosk: {
        Args: { p_device_id: string }
        Returns: {
          id: string
          last_ip: unknown
          last_seen_at: string | null
          name: string
          paired_at: string
          paired_by: string | null
          pin_fails: number
          pin_locked_until: string | null
          revoked_at: string | null
          room_id: string
          school_id: string
          secret: string
          token_hash: string
          unlock_hash: string | null
          unlocked_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "kiosk_devices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_hours_request: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: string }
        Returns: {
          created_at: string
          description: string
          hours: number
          id: string
          person_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          signup_id: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hours_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_officer_actions: { Args: { p_ids: string[] }; Returns: number }
      review_signup: {
        Args: { p_present: boolean; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      revoke_access: { Args: { p_grant_ids: string[] }; Returns: number }
      revoke_kiosk: {
        Args: { p_device_id: string }
        Returns: {
          id: string
          last_ip: unknown
          last_seen_at: string | null
          name: string
          paired_at: string
          paired_by: string | null
          pin_fails: number
          pin_locked_until: string | null
          revoked_at: string | null
          room_id: string
          school_id: string
          secret: string
          token_hash: string
          unlock_hash: string | null
          unlocked_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "kiosk_devices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      room_poster: { Args: { p_room_id: string }; Returns: string }
      save_location_presets: {
        Args: { p_presets: Json }
        Returns: {
          created_at: string
          id: string
          location: string
          match: string
          position: number
          school_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "location_presets"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      save_template: {
        Args: { p_event_id: string; p_name: string }
        Returns: string
      }
      scan: {
        Args: {
          p_auth_uid: string
          p_device_cookie?: string
          p_force_out?: boolean
          p_ticket_id: string
        }
        Returns: Json
      }
      scan_ticket: {
        Args: {
          p_code: string
          p_device_cookie?: string
          p_ip?: unknown
          p_ua?: string
        }
        Returns: Json
      }
      schedule_dont_text: { Args: { p_batch_id: string }; Returns: number }
      schedule_history: {
        Args: { p_limit?: number }
        Returns: {
          actor: string
          actor_name: string
          batch_id: string
          count: number
          created_at: string
          kind: string
          promoted: number
          quiet: boolean
          undone_at: string
        }[]
      }
      school_choices: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          id: string
          name: string
          slug: string
        }[]
      }
      school_setting: {
        Args: { p_key: string; p_school: string }
        Returns: Json
      }
      see_staff_alert: { Args: { p_id: string }; Returns: undefined }
      send_reminders: { Args: Record<PropertyKey, never>; Returns: number }
      send_texts: { Args: Record<PropertyKey, never>; Returns: number }
      series_preview: {
        Args: { p_from: string; p_until?: string; p_weekdays: number[] }
        Returns: {
          on_date: string
          status: string
        }[]
      }
      set_admin: {
        Args: { p_confirm_name: string; p_on: boolean; p_person: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_canvas_left: {
        Args: { p_left: boolean; p_person_id: string }
        Returns: undefined
      }
      set_canvas_override: {
        Args: {
          p_assignment: string
          p_kind: string
          p_person: string
          p_reason: string
          p_score: number
        }
        Returns: {
          assignment_id: string
          kind: string
          person_id: string
          reason: string
          school_id: string
          score: number | null
          set_at: string
          set_by: string
        }
        SetofOptions: {
          from: "*"
          to: "canvas_overrides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_kiosk_pin: { Args: { p_pin: string }; Returns: boolean }
      set_student_grade: { Args: { p_grade: number; p_person_id: string }; Returns: number }
      set_student_name: { Args: { p_name: string; p_person_id: string }; Returns: string }
      set_officer: {
        Args: { p_on: boolean; p_person_id: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_signup_note: {
        Args: { p_note: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_sms_opt_in: {
        Args: { p_consent_version?: string; p_phone: string; p_source?: string }
        Returns: {
          person_id: string
          phone: string
          phone_confirmed_at: string | null
          sms_consent_version: string | null
          sms_opt_in_at: string | null
          sms_opt_in_source: string | null
          sms_opt_out_at: string | null
          sms_opt_out_source: string | null
        }
        SetofOptions: {
          from: "*"
          to: "person_sms"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      shift_account_codes: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_code: string
          shift_id: string
        }[]
      }
      shifts_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          audience: string
          can_edit: boolean
          cancelled_at: string
          capacity: number
          checked_in: number
          clash_count: number
          confirmed_count: number
          credit_rule: string
          ends_at: string
          event_id: string
          id: string
          location: string
          own_location: boolean
          pay: string
          position: number
          role_name: string
          series_id: string
          series_size: number
          starts_at: string
          tag: string
          title: string
          updated_at: string
          waitlist_count: number
        }[]
      }
      sign_in_check: {
        Args: { p_email: string; p_ip_hash: string }
        Returns: Json
      }
      sign_in_domains: {
        Args: Record<PropertyKey, never>
        Returns: {
          domain: string
          kind: string
          shape: string
        }[]
      }
      sign_up: {
        Args: { p_request_id?: string; p_shift_id: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sms_inbound: {
        Args: { p_body: string; p_phone: string }
        Returns: string
      }
      sms_opt_out: { Args: Record<PropertyKey, never>; Returns: undefined }
      sms_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          opted_in: boolean
          person_id: string
        }[]
      }
      staff_drop: {
        Args: { p_reason?: string; p_signup: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      staff_on_night: {
        Args: { p_shift: string }
        Returns: {
          name: string
          role_name: string
          starts_at: string
        }[]
      }
      start_phone_verify: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sweep_kiosk: { Args: Record<PropertyKey, never>; Returns: undefined }
      switch_school: {
        Args: { p_school_id: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
          import_key: string | null
          import_run_id: string | null
          is_admin: boolean
          is_officer: boolean
          officer_by: string | null
          officer_since: string | null
          role: string
          school_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "people"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sweep_retention: { Args: Record<PropertyKey, never>; Returns: Json }
      teacher_add_signup: {
        Args: {
          p_override?: boolean
          p_person_id: string
          p_reason?: string
          p_shift_id: string
        }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      teacher_set_session: {
        Args: {
          p_in: string
          p_method?: string
          p_out: string
          p_signup_id: string
        }
        Returns: {
          attention_cleared_at: string | null
          attention_cleared_by: string | null
          attention_reasons: string[]
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          claimed_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          scan_ticket_id: string | null
          school_id: string
          shift_id: string
          signup_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      term_for: { Args: { p_at?: string; p_school: string }; Returns: string }
      texts_context: {
        Args: { p_data: string; p_text_id: string }
        Returns: {
          checked_in_at: string
          ends_at: string
          kind: string
          message_id: string
          person_id: string
          phone: string
          timezone: string
          title: string
        }[]
      }
      texts_reply: {
        Args: { p_body: string; p_message_id: string }
        Returns: boolean
      }
      undo_batch: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: Json
      }
      undo_canvas_batch: {
        Args: { p_batch: string; p_new: string }
        Returns: {
          assignment_id: string
          before: NonNullable<Json>
          canvas_progress_id: string | null
          confirmed_at: string | null
          counts: NonNullable<Json>
          created_at: string
          created_by: string
          finished_at: string | null
          id: string
          items: NonNullable<Json>
          school_id: string
          send_after: string | null
          status: string
          target_hours: number
          target_state: NonNullable<Json>
          undo_of: string | null
          undone_at: string | null
          unlinked: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "canvas_push_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      undo_import: { Args: { p_reason: string; p_run: string }; Returns: Json }
      undo_schedule_batch: { Args: { p_batch_id: string }; Returns: Json }
      undo_shift_texts: { Args: { p_shift_id: string }; Returns: number }
      undo_staff_drop: {
        Args: { p_request_id?: string; p_signup: string }
        Returns: {
          clash_flagged_at: string | null
          club: string | null
          created_at: string
          id: string
          import_key: string | null
          import_run_id: string | null
          note: string | null
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          request_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      unfreeze_curve: {
        Args: { p_assignment: string; p_reason: string }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          canvas_group_id: number | null
          created_at: string
          created_by: string | null
          due_at: string | null
          freeze_reason: string | null
          frozen_at: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          synced_fingerprint: string | null
          target_ceiling: number
          target_floor: number
          target_hours: number | null
          term_id: string
        }
        SetofOptions: {
          from: "*"
          to: "canvas_assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_school_setting: {
        Args: { p_key: string; p_value: Json }
        Returns: Json
      }
      void_hours_entry: {
        Args: { p_entry_id: string; p_reason: string }
        Returns: {
          account_code: string | null
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
          import_key: string | null
          import_run_id: string | null
          kind: string
          pay: string
          person_id: string
          reason: string
          request_id: string | null
          school_id: string
          signup_id: string | null
          term_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "hours_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
