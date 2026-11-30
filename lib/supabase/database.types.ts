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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      measurement_revisions: {
        Row: { id: string; capture_id: string; project_id: string; submitted_by: string; revision: number; draft_version: number; request_id: string; submitted_at: string; snapshot: Json }
        Insert: never
        Update: never
        Relationships: [
        ]
      }
      review_events: {
        Row: { revision_id: string; actor_id: string; decision: string; reason: string | null; created_at: string }
        Insert: never
        Update: never
        Relationships: [
          { foreignKeyName: "review_events_revision_id_fkey"; columns: ["revision_id"]; isOneToOne: true; referencedRelation: "measurement_revisions"; referencedColumns: ["id"] },
        ]
      }
      audit_events: {
        Row: { id: number; revision_id: string; actor_id: string; action: string; created_at: string }
        Insert: never
        Update: never
        Relationships: [
          { foreignKeyName: "audit_events_revision_id_fkey"; columns: ["revision_id"]; isOneToOne: false; referencedRelation: "measurement_revisions"; referencedColumns: ["id"] },
        ]
      }
      exports: {
        Row: { id: string; project_id: string; actor_id: string; request_id: string; created_at: string }
        Insert: never
        Update: never
        Relationships: [
        ]
      }
      export_lines: {
        Row: { export_id: string; revision_id: string; position: number; snapshot: Json }
        Insert: never
        Update: never
        Relationships: [
          { foreignKeyName: "export_lines_export_id_fkey"; columns: ["export_id"]; isOneToOne: false; referencedRelation: "exports"; referencedColumns: ["id"] },
          { foreignKeyName: "export_lines_revision_id_fkey"; columns: ["revision_id"]; isOneToOne: false; referencedRelation: "measurement_revisions"; referencedColumns: ["id"] },
        ]
      }
      boq_items: {
        Row: {
          code: string
          created_at: string
          id: string
          item_type: string
          name: string
          project_id: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          item_type?: string
          name: string
          project_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          item_type?: string
          name?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "boq_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      captures: {
        Row: {
          confirmation_requested: boolean
          corrections: Json
          draft_version: number
          source_metadata: Json
          boq_item_id: string
          created_at: string
          extraction: Json
          id: string
          idempotency_key: string
          location_id: string
          project_id: string
          raw_transcript: string
          source: Database["public"]["Enums"]["capture_source"]
          status: Database["public"]["Enums"]["capture_status"]
          user_id: string
        }
        Insert: {
          confirmation_requested?: boolean
          corrections?: Json
          draft_version?: number
          source_metadata?: Json
          boq_item_id: string
          created_at?: string
          extraction?: Json
          id?: string
          idempotency_key: string
          location_id: string
          project_id: string
          raw_transcript: string
          source: Database["public"]["Enums"]["capture_source"]
          status?: Database["public"]["Enums"]["capture_status"]
          user_id: string
        }
        Update: {
          confirmation_requested?: boolean
          corrections?: Json
          draft_version?: number
          source_metadata?: Json
          boq_item_id?: string
          created_at?: string
          extraction?: Json
          id?: string
          idempotency_key?: string
          location_id?: string
          project_id?: string
          raw_transcript?: string
          source?: Database["public"]["Enums"]["capture_source"]
          status?: Database["public"]["Enums"]["capture_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "captures_boq_item_id_project_id_fkey"
            columns: ["boq_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "boq_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "captures_location_id_project_id_fkey"
            columns: ["location_id", "project_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "captures_project_id_user_id_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_memberships"
            referencedColumns: ["project_id", "user_id"]
          },
        ]
      }
      location_boq_items: {
        Row: {
          boq_item_id: string
          location_id: string
          project_id: string
        }
        Insert: {
          boq_item_id: string
          location_id: string
          project_id: string
        }
        Update: {
          boq_item_id?: string
          location_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_boq_items_boq_item_id_project_id_fkey"
            columns: ["boq_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "boq_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "location_boq_items_location_id_project_id_fkey"
            columns: ["location_id", "project_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "project_id"]
          },
        ]
      }
      locations: {
        Row: {
          created_at: string
          id: string
          name: string
          project_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          project_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_memberships: {
        Row: {
          created_at: string
          project_id: string
          role: Database["public"]["Enums"]["project_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          project_id: string
          role: Database["public"]["Enums"]["project_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          role?: Database["public"]["Enums"]["project_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_memberships_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      take_capture_quota: { Args: { request_bucket: string }; Returns: boolean }
      change_workflow: { Args: { operation: string; args: Json }; Returns: Json }
    }
    Enums: {
      capture_source: "typed" | "wispr" | "speech"
      capture_status: "draft" | "processing" | "failed"
      project_role: "engineer" | "reviewer"
    }
    CompositeTypes: Record<string, never>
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
    Enums: {
      capture_source: ["typed", "wispr", "speech"],
      capture_status: ["draft", "processing", "failed"],
      project_role: ["engineer", "reviewer"],
    },
  },
} as const

