
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"clinic_id": string | null,"created_at": string,"entity": string | null,"entity_id": string | null,"id": number,"metadata": NonNullable<Json>,"scope": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"clinic_id"?: string | null,"created_at"?: string,"entity"?: string | null,"entity_id"?: string | null,"id"?: never,"metadata"?: NonNullable<Json>,"scope": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"clinic_id"?: string | null,"created_at"?: string,"entity"?: string | null,"entity_id"?: string | null,"id"?: never,"metadata"?: NonNullable<Json>,"scope"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"clinic_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"clinic_id": string,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"revoked_at": string | null,"role": Database["public"]['Enums']["clinic_role"],"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"clinic_id": string,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role": Database["public"]['Enums']["clinic_role"],"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"clinic_id"?: string,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["clinic_role"],"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinic_invitations_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"clinic_members": {
                  Row: {
                    "clinic_id": string,"created_at": string,"id": string,"role": Database["public"]['Enums']["clinic_role"],"status": Database["public"]['Enums']["member_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"created_at"?: string,"id"?: string,"role": Database["public"]['Enums']["clinic_role"],"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "clinic_id"?: string,"created_at"?: string,"id"?: string,"role"?: Database["public"]['Enums']["clinic_role"],"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinic_members_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"clinics": {
                  Row: {
                    "contact_email": string | null,"contact_phone": string | null,"created_at": string,"created_by": string | null,"id": string,"name": string,"slug": string,"status": Database["public"]['Enums']["clinic_status"],"suspended_at": string | null,"suspended_reason": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"slug": string,"status"?: Database["public"]['Enums']["clinic_status"],"suspended_at"?: string | null,"suspended_reason"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"slug"?: string,"status"?: Database["public"]['Enums']["clinic_status"],"suspended_at"?: string | null,"suspended_reason"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string | null,"id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name"?: string | null,"id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string | null,"id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"admin_create_owner_invitation":
{ Args: { "p_clinic_id": string,"p_email": string }; Returns: string
                           },
"admin_list_clinics":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_members": number,"contact_email": string,"contact_phone": string,"created_at": string,"id": string,"name": string,"pending_invitations": number,"slug": string,"status": Database["public"]['Enums']["clinic_status"],"suspended_at": string,"suspended_reason": string
            }[]
                           },
"admin_update_clinic":
{ Args: { "p_clinic_id": string,"p_contact_email"?: string,"p_contact_phone"?: string,"p_name": string,"p_slug": string }; Returns: undefined
                           },
"create_clinic":
{ Args: { "p_contact_email"?: string,"p_contact_phone"?: string,"p_name": string,"p_owner_email": string,"p_slug": string }; Returns: {
              "clinic_id": string,"invitation_token": string
            }[]
                           },
"create_invitation":
{ Args: { "p_clinic_id": string,"p_email": string,"p_role": Database["public"]['Enums']["clinic_role"] }; Returns: string
                           },
"get_invitation":
{ Args: { "p_token": string }; Returns: {
              "clinic_name": string,"clinic_slug": string,"email": string,"role": Database["public"]['Enums']["clinic_role"],"state": string
            }[]
                           },
"get_my_clinic_context":
{ Args: { "p_slug": string }; Returns: {
              "clinic_id": string,"clinic_status": Database["public"]['Enums']["clinic_status"],"member_status": Database["public"]['Enums']["member_status"],"name": string,"role": Database["public"]['Enums']["clinic_role"],"slug": string
            }[]
                           },
"get_public_clinic":
{ Args: { "p_slug": string }; Returns: {
              "name": string,"slug": string,"status": Database["public"]['Enums']["clinic_status"]
            }[]
                           },
"has_clinic_role":
{ Args: { "p_clinic_id": string,"p_roles": (Database["public"]['Enums']["clinic_role"])[] }; Returns: boolean
                           },
"is_clinic_member":
{ Args: { "p_clinic_id": string }; Returns: boolean
                           },
"is_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"list_clinic_members":
{ Args: { "p_clinic_id": string }; Returns: {
              "created_at": string,"email": string,"full_name": string,"id": string,"role": Database["public"]['Enums']["clinic_role"],"status": Database["public"]['Enums']["member_status"],"user_id": string
            }[]
                           },
"log_auth_event":
{ Args: { "p_action": string,"p_clinic_id": string }; Returns: undefined
                           },
"revoke_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"set_clinic_status":
{ Args: { "p_clinic_id": string,"p_reason"?: string,"p_status": Database["public"]['Enums']["clinic_status"] }; Returns: undefined
                           },
"update_clinic_profile":
{ Args: { "p_clinic_id": string,"p_contact_email": string,"p_contact_phone": string,"p_name": string,"p_timezone": string }; Returns: undefined
                           },
"update_member":
{ Args: { "p_member_id": string,"p_role": Database["public"]['Enums']["clinic_role"],"p_status": Database["public"]['Enums']["member_status"] }; Returns: undefined
                           },
"update_my_profile":
{ Args: { "p_full_name": string,"p_phone": string }; Returns: undefined
                           }
          }
          Enums: {
            "clinic_role": "owner"|"admin"|"reception"|"professional","clinic_status": "active"|"suspended","member_status": "active"|"disabled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "clinic_role": ["owner", "admin", "reception", "professional"],"clinic_status": ["active", "suspended"],"member_status": ["active", "disabled"]
          }
        }
} as const
