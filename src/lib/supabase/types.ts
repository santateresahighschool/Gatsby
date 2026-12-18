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
      events: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          credit_rule: string
          description: string
          drop_in: boolean
          fixed_hours: number
          id: string
          location: string
          school_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          credit_rule?: string
          description?: string
          drop_in?: boolean
          fixed_hours?: number
          id?: string
          location?: string
          school_id: string
          title: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          credit_rule?: string
          description?: string
          drop_in?: boolean
          fixed_hours?: number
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
            foreignKeyName: "events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      hours_entries: {
        Row: {
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
          kind: string
          person_id: string
          reason: string
          request_id: string | null
          school_id: string
          signup_id: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_at?: string
          hours: number
          id?: string
          kind: string
          person_id: string
          reason: string
          request_id?: string | null
          school_id: string
          signup_id?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_at?: string
          hours?: number
          id?: string
          kind?: string
          person_id?: string
          reason?: string
          request_id?: string | null
          school_id?: string
          signup_id?: string | null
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
            foreignKeyName: "hours_entries_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "hours_requests"
            referencedColumns: ["id"]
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
            referencedRelation: "signups"
            referencedColumns: ["id"]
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
            foreignKeyName: "hours_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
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
          role?: string
          school_id?: string
          status?: string
        }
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
      schools: {
        Row: {
          bell_schedule: NonNullable<Json>
          branding: NonNullable<Json>
          checkin_opens_minutes: number
          created_at: string
          grades: number[]
          hours_goal: number
          id: string
          name: string
          no_school_dates: string[]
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
          name: string
          no_school_dates?: string[]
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
          name?: string
          no_school_dates?: string[]
          slug?: string
          staff_domains?: string[]
          student_domains?: string[]
          timezone?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
          person_id: string
          shift_id: string
          signup_id: string
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          checked_in_at: string
          checked_out_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          method: string
          person_id: string
          shift_id: string
          signup_id: string
        }
        Update: {
          auto_closed?: boolean
          checked_in_at?: string
          checked_out_at?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          method?: string
          person_id?: string
          shift_id?: string
          signup_id?: string
        }
        Relationships: [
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
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          capacity: number
          close_minutes_before: number
          confirmed_count: number
          created_at: string
          ends_at: string
          event_id: string
          grades: number[] | null
          id: string
          publish_at: string | null
          qr_enabled: boolean
          school_id: string
          series_id: string | null
          starts_at: string
          waitlist_count: number
        }
        ComputedFields: never
        Insert: {
          capacity: number
          close_minutes_before?: number
          confirmed_count?: number
          created_at?: string
          ends_at: string
          event_id: string
          grades?: number[] | null
          id?: string
          publish_at?: string | null
          qr_enabled?: boolean
          school_id: string
          series_id?: string | null
          starts_at: string
          waitlist_count?: number
        }
        Update: {
          capacity?: number
          close_minutes_before?: number
          confirmed_count?: number
          created_at?: string
          ends_at?: string
          event_id?: string
          grades?: number[] | null
          id?: string
          publish_at?: string | null
          qr_enabled?: boolean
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
          created_at: string
          id: string
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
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
          created_at?: string
          id?: string
          overlap_override_by?: string | null
          overlap_override_reason?: string | null
          person_id: string
          promoted_at?: string | null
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
          created_at?: string
          id?: string
          overlap_override_by?: string | null
          overlap_override_reason?: string | null
          person_id?: string
          promoted_at?: string | null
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
            foreignKeyName: "signups_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      person_hours: {
        Row: {
          full_name: string | null
          grade: number | null
          hours: number | null
          person_id: string | null
          school_id: string | null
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
    }
    Functions: {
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
      adjust_hours: {
        Args: { p_hours: number; p_person_id: string; p_reason: string }
        Returns: {
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
          kind: string
          person_id: string
          reason: string
          request_id: string | null
          school_id: string
          signup_id: string | null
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
      cancel_signup: {
        Args: { p_signup_id: string }
        Returns: {
          created_at: string
          id: string
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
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
      check_in: {
        Args: { p_code: string; p_device_id?: string; p_shift_id: string }
        Returns: {
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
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
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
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
      claim_person: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          grade: number | null
          id: string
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
      current_person_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_school_id: { Args: Record<PropertyKey, never>; Returns: string }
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
      is_teacher: { Args: Record<PropertyKey, never>; Returns: boolean }
      kiosk_code: {
        Args: { p_shift_id: string }
        Returns: {
          code: string
          expires_at: string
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
      refresh_shift: { Args: { p_shift_id: string }; Returns: undefined }
      remove_signup: {
        Args: { p_signup_id: string }
        Returns: {
          created_at: string
          id: string
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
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
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hours_requests"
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
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hours_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_signup: {
        Args: { p_present: boolean; p_signup_id: string }
        Returns: {
          created_at: string
          id: string
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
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
      sign_up: {
        Args: { p_request_id?: string; p_shift_id: string }
        Returns: {
          created_at: string
          id: string
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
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
      teacher_add_signup: {
        Args: {
          p_override?: boolean
          p_person_id: string
          p_reason?: string
          p_shift_id: string
        }
        Returns: {
          created_at: string
          id: string
          overlap_override_by: string | null
          overlap_override_reason: string | null
          person_id: string
          promoted_at: string | null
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
          auto_closed: boolean
          checked_in_at: string
          checked_out_at: string | null
          created_at: string
          device_id: string | null
          id: string
          method: string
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
      void_hours_entry: {
        Args: { p_entry_id: string; p_reason: string }
        Returns: {
          created_at: string
          created_by: string | null
          effective_at: string
          hours: number
          id: string
          kind: string
          person_id: string
          reason: string
          request_id: string | null
          school_id: string
          signup_id: string | null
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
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
