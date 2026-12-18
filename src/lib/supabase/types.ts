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
          created_at: string
          created_by: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
          term_id: string
        }
        ComputedFields: never
        Insert: {
          canvas_assignment_id?: number | null
          canvas_course_id: number
          created_at?: string
          created_by?: string | null
          hours_goal: number
          id?: string
          name: string
          points_possible?: number
          school_id: string
          status?: string
          term_id: string
        }
        Update: {
          canvas_assignment_id?: number | null
          canvas_course_id?: number
          created_at?: string
          created_by?: string | null
          hours_goal?: number
          id?: string
          name?: string
          points_possible?: number
          school_id?: string
          status?: string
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
          matched_at: string
          matched_by: string
          person_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          canvas_user_id: number
          matched_at?: string
          matched_by: string
          person_id: string
          school_id: string
        }
        Update: {
          canvas_user_id?: number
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
      canvas_pushes: {
        Row: {
          assignment_id: string
          attempts: number
          error: string | null
          hours: number
          id: string
          last_sent_at: string | null
          last_sent_score: number | null
          person_id: string
          queued_at: string
          school_id: string
          score: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          attempts?: number
          error?: string | null
          hours: number
          id?: string
          last_sent_at?: string | null
          last_sent_score?: number | null
          person_id: string
          queued_at?: string
          school_id: string
          score: number
          status?: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          attempts?: number
          error?: string | null
          hours?: number
          id?: string
          last_sent_at?: string | null
          last_sent_score?: number | null
          person_id?: string
          queued_at?: string
          school_id?: string
          score?: number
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
          location: string
          school_id: string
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
          location?: string
          school_id: string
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
          location?: string
          school_id?: string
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
      people: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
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
          no_school_dates: string[]
          promotion_cutoff_minutes: number
          reminder_hour: number
          settings: NonNullable<Json>
          slug: string
          staff_domains: string[]
          student_domains: string[]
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
          no_school_dates?: string[]
          promotion_cutoff_minutes?: number
          reminder_hour?: number
          settings?: NonNullable<Json>
          slug: string
          staff_domains?: string[]
          student_domains?: string[]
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
          no_school_dates?: string[]
          promotion_cutoff_minutes?: number
          reminder_hour?: number
          settings?: NonNullable<Json>
          slug?: string
          staff_domains?: string[]
          student_domains?: string[]
          timezone?: string
        }
        Relationships: []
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
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          shift_id: string
          signup_id: string
        }
        ComputedFields: never
        Insert: {
          attention_cleared_at?: string | null
          attention_cleared_by?: string | null
          attention_reasons?: string[]
          auto_closed?: boolean
          checked_in_at: string
          checked_out_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          method: string
          needs_attention?: never
          person_id: string
          shift_id: string
          signup_id: string
        }
        Update: {
          attention_cleared_at?: string | null
          attention_cleared_by?: string | null
          attention_reasons?: string[]
          auto_closed?: boolean
          checked_in_at?: string
          checked_out_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          method?: string
          needs_attention?: never
          person_id?: string
          shift_id?: string
          signup_id?: string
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
          pay: string
          position: number
          publish_at: string | null
          qr_enabled: boolean
          role_name: string | null
          school_id: string
          series_id: string | null
          starts_at: string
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
          pay?: string
          position?: number
          publish_at?: string | null
          qr_enabled?: boolean
          role_name?: string | null
          school_id: string
          series_id?: string | null
          starts_at: string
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
          pay?: string
          position?: number
          publish_at?: string | null
          qr_enabled?: boolean
          role_name?: string | null
          school_id?: string
          series_id?: string | null
          starts_at?: string
          waitlist_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "shifts_event_id_school_id_fkey"
            columns: ["event_id", "school_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      signups: {
        Row: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
          seq: number
          shift_id: string
          slot: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clash_flagged_at?: string | null
          created_at?: string
          id?: string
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
          seq?: never
          shift_id: string
          slot: string
          state?: string
          updated_at?: string
        }
        Update: {
          clash_flagged_at?: string | null
          created_at?: string
          id?: string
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
          seq?: never
          shift_id?: string
          slot?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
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
          created_at: string
          id: string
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
      _canvas_enqueue_term: {
        Args: { p_assignment: string; p_zeros?: boolean }
        Returns: undefined
      }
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
      _door_actor: {
        Args: { p_shift_id: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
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
      _enqueue_shift_changed: {
        Args: { p_shift_id: string }
        Returns: undefined
      }
      _enqueue_sms: {
        Args: {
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
      _refresh_clash: { Args: { p_signup_id: string }; Returns: undefined }
      _remove_signup: {
        Args: { p_actor: string; p_reason: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
          created_at: string
          id: string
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
      _sync_officer: { Args: { p_person: string }; Returns: undefined }
      _term_end: { Args: { p_school: string }; Returns: string }
      adjust_hours: {
        Args: { p_hours: number; p_person_id: string; p_reason: string }
        Returns: {
          account_code: string | null
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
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
      cancel_shift: {
        Args: {
          p_batch_id: string
          p_credit_present?: boolean
          p_reason: string
          p_shift_id: string
        }
        Returns: Json
      }
      can: { Args: { p_cap: string; p_event?: string }; Returns: boolean }
      can_person: {
        Args: { p_cap: string; p_person: string }
        Returns: boolean
      }
      cancel_signup: {
        Args: { p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          shift_id: string
          signup_id: string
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
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          shift_id: string
          signup_id: string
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
          canvas_assignment_id: number
          canvas_course_id: number
          canvas_user_id: number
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
        Args: Record<PropertyKey, never>
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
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
      close_stale_sessions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      confirm_sms_phone: { Args: { p_person_id: string }; Returns: undefined }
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
      current_person_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_school_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_term_id: { Args: Record<PropertyKey, never>; Returns: string }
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
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          shift_id: string
          signup_id: string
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
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          shift_id: string
          signup_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      door_give_spot: {
        Args: { p_from_signup_id: string; p_to_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
      duplicate_event: {
        Args: {
          p_batch_id: string
          p_date: string
          p_event_id: string
          p_start?: string
        }
        Returns: Json
      }
      enqueue_reminders: { Args: { p_now?: string }; Returns: number }
      finish_canvas_push: {
        Args: {
          p_error?: string
          p_id: string
          p_ok: boolean
          p_pushed_score?: number
        }
        Returns: undefined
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
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_console: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_officer: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_teacher: { Args: Record<PropertyKey, never>; Returns: boolean }
      kiosk_code: {
        Args: { p_shift_id: string }
        Returns: {
          code: string
          expires_at: string
          seconds_left: number
          server_now: string
        }[]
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
          p_method: string
          p_person_id: string
        }
        Returns: undefined
      }
      log_expired_access: { Args: Record<PropertyKey, never>; Returns: number }
      mark_canvas_assignment_created: {
        Args: { p_canvas_assignment_id: number; p_id: string }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          created_at: string
          created_by: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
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
      plan_canvas_assignment: {
        Args: { p_course_id: number; p_name: string; p_term_id: string }
        Returns: {
          canvas_assignment_id: number | null
          canvas_course_id: number
          created_at: string
          created_by: string | null
          hours_goal: number
          id: string
          name: string
          points_possible: number
          school_id: string
          status: string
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
      promote_signup: {
        Args: { p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
      refresh_shift: { Args: { p_shift_id: string }; Returns: undefined }
      remove_signup: {
        Args: { p_reason: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
        Args: { p_description: string; p_hours: number }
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
      resolve_clash: {
        Args: { p_reason: string; p_signup_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
          created_at: string
          id: string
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
      save_template: {
        Args: { p_event_id: string; p_name: string }
        Returns: string
      }
      shift_account_codes: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_code: string
          shift_id: string
        }[]
      }
      hours_account_codes: {
        Args: { p_person_id?: string }
        Returns: {
          account_code: string
          entry_id: string
        }[]
      }
      series_preview: {
        Args: { p_from: string; p_until?: string; p_weekdays: number[] }
        Returns: {
          on_date: string
          status: string
        }[]
      }
      revoke_access: { Args: { p_grant_ids: string[] }; Returns: number }
      send_reminders: { Args: Record<PropertyKey, never>; Returns: number }
      set_admin: {
        Args: { p_confirm_name: string; p_on: boolean; p_person: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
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
      set_officer: {
        Args: { p_on: boolean; p_person_id: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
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
          created_at: string
          id: string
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
      sign_up: {
        Args: { p_request_id?: string; p_shift_id: string }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
      teacher_add_signup: {
        Args: {
          p_override?: boolean
          p_person_id: string
          p_reason?: string
          p_shift_id: string
        }
        Returns: {
          clash_flagged_at: string | null
          created_at: string
          id: string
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
          created_at: string
          device_id: string | null
          id: string
          method: string
          needs_attention: boolean | null
          person_id: string
          shift_id: string
          signup_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      term_for: { Args: { p_at?: string; p_school: string }; Returns: string }
      undo_batch: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: Json
      }
      my_school_flags: { Args: Record<PropertyKey, never>; Returns: Json }
      my_waitlist_positions: { Args: Record<PropertyKey, never>; Returns: { signup_id: string; place: number }[] }
      school_setting: { Args: { p_key: string; p_school: string }; Returns: Json }
      update_school_setting: { Args: { p_key: string; p_value: Json }; Returns: Json }
      void_hours_entry: {
        Args: { p_entry_id: string; p_reason: string }
        Returns: {
          account_code: string | null
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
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
