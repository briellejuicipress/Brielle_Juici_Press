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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          id: string
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          ip_hash: string | null
          last_active_at: string
          reauth_at: string
          revoked_at: string | null
          revoked_reason: string | null
          session_epoch: number
          user_agent_hash: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          ip_hash?: string | null
          last_active_at?: string
          reauth_at?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          session_epoch?: number
          user_agent_hash?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          ip_hash?: string | null
          last_active_at?: string
          reauth_at?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          session_epoch?: number
          user_agent_hash?: string | null
          user_id?: string
        }
        Relationships: []
      }
      app_owner: {
        Row: {
          created_at: string
          id: boolean
          mfa_required: boolean
          owner_user_id: string
          session_epoch: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: boolean
          mfa_required?: boolean
          owner_user_id: string
          session_epoch?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          mfa_required?: boolean
          owner_user_id?: string
          session_epoch?: number
          updated_at?: string
        }
        Relationships: []
      }
      auth_lockouts: {
        Row: {
          bucket_key: string
          failed_attempts: number
          first_failed_at: string
          last_failed_at: string
          locked_until: string | null
          updated_at: string
        }
        Insert: {
          bucket_key: string
          failed_attempts?: number
          first_failed_at?: string
          last_failed_at?: string
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          bucket_key?: string
          failed_attempts?: number
          first_failed_at?: string
          last_failed_at?: string
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          created_at: string
          description: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          ends_at: string | null
          id: string
          is_active: boolean
          max_discount_amount: number | null
          max_uses: number | null
          min_order_amount: number
          name: string
          starts_at: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          updated_at: string
          uses_count: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          min_order_amount?: number
          name: string
          starts_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          updated_at?: string
          uses_count?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          min_order_amount?: number
          name?: string
          starts_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          updated_at?: string
          uses_count?: number
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          customer_id: string
          discount_amount: number
          id: string
          order_id: string
          redeemed_at: string
        }
        Insert: {
          coupon_id: string
          customer_id: string
          discount_amount?: number
          id?: string
          order_id: string
          redeemed_at?: string
        }
        Update: {
          coupon_id?: string
          customer_id?: string
          discount_amount?: number
          id?: string
          order_id?: string
          redeemed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      coupons: {
        Row: {
          allowed_customer_ids: string[]
          campaign_id: string | null
          code: string
          created_at: string
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_discount_amount: number | null
          max_uses: number | null
          max_uses_per_customer: number | null
          min_order_amount: number
          stackable: boolean
          updated_at: string
          used_count: number
        }
        Insert: {
          allowed_customer_ids?: string[]
          campaign_id?: string | null
          code: string
          created_at?: string
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          max_uses_per_customer?: number | null
          min_order_amount?: number
          stackable?: boolean
          updated_at?: string
          used_count?: number
        }
        Update: {
          allowed_customer_ids?: string[]
          campaign_id?: string | null
          code?: string
          created_at?: string
          discount_type?: Database["public"]["Enums"]["discount_type"]
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          max_uses_per_customer?: number | null
          min_order_amount?: number
          stackable?: boolean
          updated_at?: string
          used_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "coupons_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_addresses: {
        Row: {
          address_line1: string
          address_line2: string | null
          area: string | null
          city: string
          created_at: string
          delivery_instructions: string | null
          id: string
          is_default: boolean
          label: string
          phone: string
          recipient_name: string
          region: string
          updated_at: string
          user_id: string
        }
        Insert: {
          address_line1: string
          address_line2?: string | null
          area?: string | null
          city?: string
          created_at?: string
          delivery_instructions?: string | null
          id?: string
          is_default?: boolean
          label?: string
          phone: string
          recipient_name: string
          region?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          area?: string | null
          city?: string
          created_at?: string
          delivery_instructions?: string | null
          id?: string
          is_default?: boolean
          label?: string
          phone?: string
          recipient_name?: string
          region?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_segments: {
        Row: {
          color: string
          created_at: string
          inactive_days: number | null
          is_active: boolean
          label: string
          min_orders: number
          min_spend: number
          segment_key: string
        }
        Insert: {
          color?: string
          created_at?: string
          inactive_days?: number | null
          is_active?: boolean
          label: string
          min_orders?: number
          min_spend?: number
          segment_key: string
        }
        Update: {
          color?: string
          created_at?: string
          inactive_days?: number | null
          is_active?: boolean
          label?: string
          min_orders?: number
          min_spend?: number
          segment_key?: string
        }
        Relationships: []
      }
      deliveries: {
        Row: {
          address_text: string | null
          area: string | null
          assigned_at: string | null
          created_at: string
          delivered_at: string | null
          delivery_fee: number
          driver_id: string | null
          eta_at: string | null
          failed_at: string | null
          id: string
          incident_notes: string | null
          notes: string | null
          order_id: string
          picked_up_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          address_text?: string | null
          area?: string | null
          assigned_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee?: number
          driver_id?: string | null
          eta_at?: string | null
          failed_at?: string | null
          id?: string
          incident_notes?: string | null
          notes?: string | null
          order_id: string
          picked_up_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address_text?: string | null
          area?: string | null
          assigned_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee?: number
          driver_id?: string | null
          eta_at?: string | null
          failed_at?: string | null
          id?: string
          incident_notes?: string | null
          notes?: string | null
          order_id?: string
          picked_up_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "delivery_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      delivery_events: {
        Row: {
          actor_id: string | null
          created_at: string
          delivery_id: string
          from_status: string | null
          id: number
          note: string | null
          to_status: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          delivery_id: string
          from_status?: string | null
          id?: never
          note?: string | null
          to_status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          delivery_id?: string
          from_status?: string | null
          id?: never
          note?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_persons: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          is_online: boolean
          phone: string | null
          rating: number
          updated_at: string
          user_id: string | null
          vehicle: string | null
        }
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          is_active?: boolean
          is_online?: boolean
          phone?: string | null
          rating?: number
          updated_at?: string
          user_id?: string | null
          vehicle?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          is_online?: boolean
          phone?: string | null
          rating?: number
          updated_at?: string
          user_id?: string | null
          vehicle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_persons_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          entry_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entry_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entry_id?: string | null
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "financial_audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          description: string
          discount_amount: number
          entry_type: string
          gross_amount: number
          id: string
          metadata: Json
          occurred_at: string
          payment_method: string | null
          reference: string | null
          refund_amount: number
          updated_at: string
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          created_by?: string | null
          description: string
          discount_amount?: number
          entry_type: string
          gross_amount?: number
          id?: string
          metadata?: Json
          occurred_at?: string
          payment_method?: string | null
          reference?: string | null
          refund_amount?: number
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          discount_amount?: number
          entry_type?: string
          gross_amount?: number
          id?: string
          metadata?: Json
          occurred_at?: string
          payment_method?: string | null
          reference?: string | null
          refund_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredient_inventory: {
        Row: {
          available_quantity: number
          ingredient_id: string
          reorder_level: number
          updated_at: string
        }
        Insert: {
          available_quantity?: number
          ingredient_id: string
          reorder_level?: number
          updated_at?: string
        }
        Update: {
          available_quantity?: number
          ingredient_id?: string
          reorder_level?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingredient_inventory_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: true
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredient_movements: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          ingredient_id: string
          movement_type: string
          quantity: number
          reason: string | null
          reference: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          ingredient_id: string
          movement_type: string
          quantity: number
          reason?: string | null
          reference?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          ingredient_id?: string
          movement_type?: string
          quantity?: number
          reason?: string | null
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ingredient_movements_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingredient_movements_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredients: {
        Row: {
          created_at: string
          id: string
          name: string
          unit: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          unit?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          unit?: string
        }
        Relationships: []
      }
      inventory: {
        Row: {
          available_quantity: number
          product_id: string
          reorder_level: number
          updated_at: string
        }
        Insert: {
          available_quantity?: number
          product_id: string
          reorder_level?: number
          updated_at?: string
        }
        Update: {
          available_quantity?: number
          product_id?: string
          reorder_level?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          created_at: string
          id: string
          movement_type: Database["public"]["Enums"]["inventory_movement_type"]
          performed_by: string | null
          product_id: string
          quantity: number
          reason: string | null
          reference_order_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          movement_type: Database["public"]["Enums"]["inventory_movement_type"]
          performed_by?: string | null
          product_id: string
          quantity: number
          reason?: string | null
          reference_order_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          movement_type?: Database["public"]["Enums"]["inventory_movement_type"]
          performed_by?: string | null
          product_id?: string
          quantity?: number
          reason?: string | null
          reference_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_reference_order_id_fkey"
            columns: ["reference_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_reference_order_id_fkey"
            columns: ["reference_order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      order_idempotency_keys: {
        Row: {
          created_at: string
          customer_id: string
          key: string
          order_id: string | null
          request_hash: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          key: string
          order_id?: string | null
          request_hash: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          key?: string
          order_id?: string | null
          request_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_idempotency_keys_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_idempotency_keys_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_idempotency_keys_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          line_total: number
          order_id: string
          product_id: string | null
          product_name: string
          product_slug: string | null
          quantity: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          line_total?: number
          order_id: string
          product_id?: string | null
          product_name: string
          product_slug?: string | null
          quantity: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name?: string
          product_slug?: string | null
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          contact_email: string | null
          contact_name: string
          contact_phone: string
          created_at: string
          currency: string
          customer_id: string | null
          delivery_address: string | null
          delivery_area: string | null
          delivery_city: string | null
          delivery_fee: number
          delivery_instructions: string | null
          delivery_region: string | null
          discount: number
          id: string
          legacy_id: string | null
          legacy_source: string | null
          order_number: string
          paid_at: string | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          placed_at: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          contact_email?: string | null
          contact_name: string
          contact_phone: string
          created_at?: string
          currency?: string
          customer_id?: string | null
          delivery_address?: string | null
          delivery_area?: string | null
          delivery_city?: string | null
          delivery_fee?: number
          delivery_instructions?: string | null
          delivery_region?: string | null
          discount?: number
          id?: string
          legacy_id?: string | null
          legacy_source?: string | null
          order_number?: string
          paid_at?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          placed_at?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string
          contact_phone?: string
          created_at?: string
          currency?: string
          customer_id?: string | null
          delivery_address?: string | null
          delivery_area?: string | null
          delivery_city?: string | null
          delivery_fee?: number
          delivery_instructions?: string | null
          delivery_region?: string | null
          discount?: number
          id?: string
          legacy_id?: string | null
          legacy_source?: string | null
          order_number?: string
          paid_at?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          placed_at?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          amount_pesewas: number | null
          body_hash: string | null
          created_at: string
          currency: string | null
          details: Json
          event_key: string | null
          event_timestamp: string | null
          event_type: string
          id: number
          key_id: string | null
          new_status: string | null
          order_id: string | null
          payment_id: string | null
          previous_status: string | null
          processing_result: string | null
          provider: string | null
          provider_event: string | null
          provider_status: string | null
          reference: string | null
          signature_mode: string | null
        }
        Insert: {
          amount_pesewas?: number | null
          body_hash?: string | null
          created_at?: string
          currency?: string | null
          details?: Json
          event_key?: string | null
          event_timestamp?: string | null
          event_type: string
          id?: never
          key_id?: string | null
          new_status?: string | null
          order_id?: string | null
          payment_id?: string | null
          previous_status?: string | null
          processing_result?: string | null
          provider?: string | null
          provider_event?: string | null
          provider_status?: string | null
          reference?: string | null
          signature_mode?: string | null
        }
        Update: {
          amount_pesewas?: number | null
          body_hash?: string | null
          created_at?: string
          currency?: string | null
          details?: Json
          event_key?: string | null
          event_timestamp?: string | null
          event_type?: string
          id?: never
          key_id?: string | null
          new_status?: string | null
          order_id?: string | null
          payment_id?: string | null
          previous_status?: string | null
          processing_result?: string | null
          provider?: string | null
          provider_event?: string | null
          provider_status?: string | null
          reference?: string | null
          signature_mode?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "phase05_payment_facts"
            referencedColumns: ["payment_id"]
          },
        ]
      }
      payment_reconciliation_flags: {
        Row: {
          actual: Json
          created_at: string
          detail: string | null
          expected: Json
          flag_type: string
          id: number
          order_id: string | null
          reference: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          status: string
        }
        Insert: {
          actual?: Json
          created_at?: string
          detail?: string | null
          expected?: Json
          flag_type: string
          id?: never
          order_id?: string | null
          reference?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          status?: string
        }
        Update: {
          actual?: Json
          created_at?: string
          detail?: string | null
          expected?: Json
          flag_type?: string
          id?: never
          order_id?: string | null
          reference?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_reconciliation_flags_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reconciliation_flags_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "payment_reconciliation_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_events: {
        Row: {
          attempts: number
          body_hash: string | null
          event_key: string
          event_type: string
          key_id: string | null
          processed_at: string | null
          processing_status: string
          provider: string | null
          received_at: string
          reference: string | null
          result: Json
          signature_mode: string | null
        }
        Insert: {
          attempts?: number
          body_hash?: string | null
          event_key: string
          event_type: string
          key_id?: string | null
          processed_at?: string | null
          processing_status: string
          provider?: string | null
          received_at?: string
          reference?: string | null
          result?: Json
          signature_mode?: string | null
        }
        Update: {
          attempts?: number
          body_hash?: string | null
          event_key?: string
          event_type?: string
          key_id?: string | null
          processed_at?: string | null
          processing_status?: string
          provider?: string | null
          received_at?: string
          reference?: string | null
          result?: Json
          signature_mode?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          amount_pesewas: number | null
          attempt: number
          channel: string | null
          completed_at: string | null
          created_at: string
          currency: string
          customer_id: string | null
          customer_phone_number: string | null
          display_text: string | null
          event_key: string | null
          external_transaction_id: string | null
          failure_reason: string | null
          fees_pesewas: number | null
          financial_transaction_id: string | null
          gateway_response: string | null
          id: string
          initialization: Json
          initialized_at: string | null
          initiated_at: string | null
          last_checked_at: string | null
          last_verified_at: string | null
          metadata: Json
          mode: string
          next_check_at: string | null
          order_id: string
          order_total: number | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          phone: string | null
          provider: string
          provider_code: string | null
          provider_event: string | null
          provider_reference: string | null
          provider_status: string | null
          provider_transaction_id: string | null
          raw_payload: Json | null
          reference: string
          refunded_at: string | null
          reversed_at: string | null
          status: string
          updated_at: string
          verification: Json | null
          verified_at: string | null
        }
        Insert: {
          amount: number
          amount_pesewas?: number | null
          attempt?: number
          channel?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          customer_id?: string | null
          customer_phone_number?: string | null
          display_text?: string | null
          event_key?: string | null
          external_transaction_id?: string | null
          failure_reason?: string | null
          fees_pesewas?: number | null
          financial_transaction_id?: string | null
          gateway_response?: string | null
          id?: string
          initialization?: Json
          initialized_at?: string | null
          initiated_at?: string | null
          last_checked_at?: string | null
          last_verified_at?: string | null
          metadata?: Json
          mode?: string
          next_check_at?: string | null
          order_id: string
          order_total?: number | null
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          phone?: string | null
          provider?: string
          provider_code?: string | null
          provider_event?: string | null
          provider_reference?: string | null
          provider_status?: string | null
          provider_transaction_id?: string | null
          raw_payload?: Json | null
          reference: string
          refunded_at?: string | null
          reversed_at?: string | null
          status?: string
          updated_at?: string
          verification?: Json | null
          verified_at?: string | null
        }
        Update: {
          amount?: number
          amount_pesewas?: number | null
          attempt?: number
          channel?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          customer_id?: string | null
          customer_phone_number?: string | null
          display_text?: string | null
          event_key?: string | null
          external_transaction_id?: string | null
          failure_reason?: string | null
          fees_pesewas?: number | null
          financial_transaction_id?: string | null
          gateway_response?: string | null
          id?: string
          initialization?: Json
          initialized_at?: string | null
          initiated_at?: string | null
          last_checked_at?: string | null
          last_verified_at?: string | null
          metadata?: Json
          mode?: string
          next_check_at?: string | null
          order_id?: string
          order_total?: number | null
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          phone?: string | null
          provider?: string
          provider_code?: string | null
          provider_event?: string | null
          provider_reference?: string | null
          provider_status?: string | null
          provider_transaction_id?: string | null
          raw_payload?: Json | null
          reference?: string
          refunded_at?: string | null
          reversed_at?: string | null
          status?: string
          updated_at?: string
          verification?: Json | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      product_ingredient_recipes: {
        Row: {
          ingredient_id: string
          product_id: string
          quantity: number
        }
        Insert: {
          ingredient_id: string
          product_id: string
          quantity: number
        }
        Update: {
          ingredient_id?: string
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_ingredient_recipes_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_ingredient_recipes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          currency: string
          description: string | null
          id: string
          image_url: string | null
          ingredients: string[]
          is_active: boolean
          is_featured: boolean
          name: string
          nutrition: Json
          price: number
          rating: number | null
          review_count: number
          sku: string | null
          slug: string
          subtitle: string | null
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_url?: string | null
          ingredients?: string[]
          is_active?: boolean
          is_featured?: boolean
          name: string
          nutrition?: Json
          price: number
          rating?: number | null
          review_count?: number
          sku?: string | null
          slug: string
          subtitle?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_url?: string | null
          ingredients?: string[]
          is_active?: boolean
          is_featured?: boolean
          name?: string
          nutrition?: Json
          price?: number
          rating?: number | null
          review_count?: number
          sku?: string | null
          slug?: string
          subtitle?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          content: string | null
          created_at: string
          customer_id: string
          id: string
          moderation_status: Database["public"]["Enums"]["moderation_status"]
          order_id: string | null
          product_id: string
          rating: number
          title: string | null
          updated_at: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          customer_id: string
          id?: string
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          order_id?: string | null
          product_id: string
          rating: number
          title?: string | null
          updated_at?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          moderation_status?: Database["public"]["Enums"]["moderation_status"]
          order_id?: string | null
          product_id?: string
          rating?: number
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          name: Database["public"]["Enums"]["user_role"]
          rank: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          name: Database["public"]["Enums"]["user_role"]
          rank: number
        }
        Update: {
          created_at?: string
          description?: string | null
          name?: Database["public"]["Enums"]["user_role"]
          rank?: number
        }
        Relationships: []
      }
      scorecard_targets: {
        Row: {
          created_at: string
          description: string
          label: string
          lower_is_better: boolean
          metric_key: string
          period: string
          target: number
          unit: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          description?: string
          label: string
          lower_is_better?: boolean
          metric_key: string
          period?: string
          target: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          label?: string
          lower_is_better?: boolean
          metric_key?: string
          period?: string
          target?: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scorecard_targets_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          business_name: string
          contact: Json
          currency: string
          delivery_fee: number
          free_delivery_threshold: number
          id: boolean
          notifications: Json
          opening_hours: Json
          order_form_pricing: Json
          tax_rate: number
          updated_at: string
          whatsapp_number: string | null
        }
        Insert: {
          business_name?: string
          contact?: Json
          currency?: string
          delivery_fee?: number
          free_delivery_threshold?: number
          id?: boolean
          notifications?: Json
          opening_hours?: Json
          order_form_pricing?: Json
          tax_rate?: number
          updated_at?: string
          whatsapp_number?: string | null
        }
        Update: {
          business_name?: string
          contact?: Json
          currency?: string
          delivery_fee?: number
          free_delivery_threshold?: number
          id?: boolean
          notifications?: Json
          opening_hours?: Json
          order_form_pricing?: Json
          tax_rate?: number
          updated_at?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_role_fkey"
            columns: ["role"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["name"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      phase05_payment_facts: {
        Row: {
          amount: number | null
          created_at: string | null
          customer_id: string | null
          is_refund: boolean | null
          is_sale: boolean | null
          occurred_at: string | null
          occurred_date: string | null
          order_id: string | null
          paid_at: string | null
          payment_id: string | null
          payment_method: string | null
          provider: string | null
          reference: string | null
          status: string | null
        }
        Insert: {
          amount?: never
          created_at?: string | null
          customer_id?: string | null
          is_refund?: never
          is_sale?: never
          occurred_at?: never
          occurred_date?: never
          order_id?: string | null
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: never
          provider?: string | null
          reference?: string | null
          status?: string | null
        }
        Update: {
          amount?: never
          created_at?: string | null
          customer_id?: string | null
          is_refund?: never
          is_sale?: never
          occurred_at?: never
          occurred_date?: never
          order_id?: string | null
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: never
          provider?: string | null
          reference?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "phase05_revenue_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      phase05_revenue_orders: {
        Row: {
          contact_name: string | null
          contact_phone: string | null
          customer_id: string | null
          delivery_area: string | null
          discount: number | null
          gross: number | null
          net: number | null
          order_id: string | null
          order_number: string | null
          order_payment_status: string | null
          order_status: string | null
          paid_amount: number | null
          placed_at: string | null
          placed_date: string | null
          recognized_at: string | null
          recognized_date: string | null
          refund: number | null
          units: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      adjust_inventory_stock: {
        Args: {
          p_actor_id: string
          p_movement_type: string
          p_product_id: string
          p_quantity: number
          p_reason: string
          p_reference_order_id: string
        }
        Returns: string
      }
      analytics_customers: {
        Args: {
          p_from: string
          p_limit: number
          p_offset: number
          p_to: string
        }
        Returns: Json
      }
      analytics_delivery: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      analytics_inventory: {
        Args: { p_limit: number; p_offset: number }
        Returns: Json
      }
      analytics_ledger: {
        Args: {
          p_from: string
          p_limit: number
          p_offset: number
          p_to: string
        }
        Returns: Json
      }
      analytics_orders: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      analytics_overview: {
        Args: {
          p_from: string
          p_previous_from: string
          p_previous_to: string
          p_to: string
        }
        Returns: Json
      }
      analytics_products: {
        Args: { p_from: string; p_limit: number; p_to: string }
        Returns: Json
      }
      analytics_revenue: {
        Args: {
          p_from: string
          p_granularity: string
          p_group_by: string
          p_previous_from: string
          p_previous_to: string
          p_to: string
        }
        Returns: Json
      }
      analytics_scorecards: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      apply_payment_transition: {
        Args: {
          p_amount_pesewas?: number
          p_body_hash?: string
          p_currency?: string
          p_details?: Json
          p_event_key: string
          p_event_type: string
          p_key_id?: string
          p_new_status: string
          p_occurred_at?: string
          p_paid_at?: string
          p_provider_reference?: string
          p_provider_status?: string
          p_reference: string
          p_signature_mode?: string
          p_verification?: Json
        }
        Returns: {
          applied: boolean
          duplicate: boolean
          new_status: string
          order_number: string
          previous_status: string
          stale: boolean
          unmatched: boolean
        }[]
      }
      assign_user_role: {
        Args: {
          new_role: Database["public"]["Enums"]["user_role"]
          target_user: string
        }
        Returns: undefined
      }
      can_access_order: { Args: { target_order_id: string }; Returns: boolean }
      can_transition_payment_status: {
        Args: { p_from: string; p_to: string }
        Returns: boolean
      }
      check_auth_lockout: {
        Args: { p_bucket_key: string; p_decay_seconds?: number }
        Returns: {
          allowed: boolean
          failed_attempts: number
          retry_after_seconds: number
        }[]
      }
      clear_auth_lockout: {
        Args: { p_bucket_key: string }
        Returns: undefined
      }
      create_brielle_order: {
        Args: {
          p_card_last4: string
          p_contact_email: string
          p_contact_name: string
          p_contact_phone: string
          p_coupon_code: string
          p_customer_id: string
          p_delivery_address: string
          p_delivery_area: string
          p_delivery_instructions: string
          p_idempotency_key: string
          p_items: Json
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_payment_provider: string
          p_request_hash: string
        }
        Returns: Json
      }
      create_manual_brielle_order: {
        Args: {
          p_actor_id: string
          p_contact_email?: string | null
          p_contact_name?: string
          p_contact_phone?: string
          p_customer_id?: string | null
          p_deduct_stock?: boolean
          p_delivery_address?: string
          p_delivery_area?: string
          p_delivery_fee?: number
          p_delivery_instructions?: string
          p_discount?: number
          p_items?: Json
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
          p_payment_status?: Database["public"]["Enums"]["payment_status"]
          p_placed_at?: string | null
          p_status?: Database["public"]["Enums"]["order_status"]
        }
        Returns: Json
      }
      delete_brielle_orders: {
        Args: {
          p_actor_id: string
          p_identifiers: string[]
        }
        Returns: Json
      }
      current_user_roles: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"][]
      }
      delete_financial_entries: {
        Args: { p_actor_id: string; p_ids: string[] }
        Returns: number
      }
      delete_financial_entry: {
        Args: { p_actor_id: string; p_id: string }
        Returns: boolean
      }
      has_role: {
        Args: { allowed: Database["public"]["Enums"]["user_role"][] }
        Returns: boolean
      }
      invalidate_owner_sessions: {
        Args: { p_owner_user_id: string; p_reason?: string }
        Returns: number
      }
      is_aal2: { Args: never; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_manager: { Args: never; Returns: boolean }
      is_owner_user: { Args: { target_user_id?: string }; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      is_super_admin: { Args: never; Returns: boolean }
      is_trusted_context: { Args: never; Returns: boolean }
      order_is_unclaimed: {
        Args: { target_order_id: string }
        Returns: boolean
      }
      record_auth_failure: {
        Args: {
          p_bucket_key: string
          p_decay_seconds?: number
          p_max_lockout_seconds?: number
        }
        Returns: {
          failed_attempts: number
          locked_until: string | null
          retry_after_seconds: number
        }[]
      }
      record_financial_entry: {
        Args: {
          p_actor_id: string
          p_amount: number
          p_category: string
          p_description: string
          p_metadata?: Json
          p_occurred_at: string
          p_reference: string
          p_type: string
        }
        Returns: string
      }
      set_scorecard_target: {
        Args: {
          p_actor_id: string
          p_label: string
          p_lower_is_better: boolean
          p_metric_key: string
          p_period: string
          p_target: number
          p_unit: string
        }
        Returns: undefined
      }
      update_brielle_order_details: {
        Args: {
          p_actor_id: string
          p_contact_email?: string | null
          p_contact_name?: string | null
          p_contact_phone?: string | null
          p_delivery_address?: string | null
          p_delivery_area?: string | null
          p_delivery_fee?: number | null
          p_delivery_instructions?: string | null
          p_discount?: number | null
          p_items?: Json | null
          p_order_id?: string | null
          p_order_number?: string | null
          p_payment_method?: Database["public"]["Enums"]["payment_method"] | null
          p_payment_status?: Database["public"]["Enums"]["payment_status"] | null
          p_status?: Database["public"]["Enums"]["order_status"] | null
        }
        Returns: Json
      }
      update_brielle_order_status: {
        Args: {
          p_new_status: Database["public"]["Enums"]["order_status"]
          p_order_number: string
        }
        Returns: Json
      }
      update_delivery_status: {
        Args: {
          p_actor_id: string
          p_delivery_id: string
          p_driver_id: string
          p_note: string
          p_status: string
        }
        Returns: Json
      }
      update_financial_entry: {
        Args: {
          p_actor_id: string
          p_amount: number
          p_category: string
          p_description: string
          p_id: string
          p_metadata?: Json
          p_occurred_at: string
          p_reference: string
          p_type: string
        }
        Returns: boolean
      }
    }
    Enums: {
      account_status: "active" | "suspended" | "pending_verification"
      campaign_status: "draft" | "scheduled" | "active" | "paused" | "expired"
      discount_type: "percentage" | "fixed"
      inventory_movement_type:
        | "restock"
        | "sale"
        | "adjustment"
        | "damage"
        | "return"
        | "transfer"
      moderation_status: "pending" | "approved" | "rejected"
      order_status:
        | "pending"
        | "processing"
        | "shipped"
        | "delivered"
        | "cancelled"
      payment_method:
        | "mtn_momo"
        | "telecel_cash"
        | "at_money"
        | "card"
        | "cod"
        | "bank_transfer"
      payment_status: "pending" | "paid" | "failed" | "refunded"
      user_role: "customer" | "staff" | "manager" | "admin" | "super_admin"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["active", "suspended", "pending_verification"],
      campaign_status: ["draft", "scheduled", "active", "paused", "expired"],
      discount_type: ["percentage", "fixed"],
      inventory_movement_type: [
        "restock",
        "sale",
        "adjustment",
        "damage",
        "return",
        "transfer",
      ],
      moderation_status: ["pending", "approved", "rejected"],
      order_status: [
        "pending",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      payment_method: [
        "mtn_momo",
        "telecel_cash",
        "at_money",
        "card",
        "cod",
        "bank_transfer",
      ],
      payment_status: ["pending", "paid", "failed", "refunded"],
      user_role: ["customer", "staff", "manager", "admin", "super_admin"],
    },
  },
} as const
