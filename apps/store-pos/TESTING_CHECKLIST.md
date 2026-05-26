# Pedro's Store POS — Testing Checklist

> Work through each section manually in the browser. Tick off items as you verify them.

---

## 1. Authentication

- [ ] Valid email + password logs in and redirects to the dashboard
- [ ] Wrong credentials shows an error message (no redirect)
- [ ] A LOGIN event is written to audit logs on successful login
- [ ] Refreshing the page keeps the user logged in (session cookie valid)
- [ ] Clicking "Sign Out" shows a confirmation modal
- [ ] Confirming logs the user out and redirects to `/login`
- [ ] A LOGOUT event appears in audit logs
- [ ] Navigating to a protected route while logged out redirects to `/login`
- [ ] `/forgot-password` page loads and sends a reset email
- [ ] `/reset-password` page loads and accepts a new password
.
---

## 2. Role-Based Access Control

- [ ] Admin sees all stores in the sidebar dropdown
- [ ] Staff sees only their one assigned store (no dropdown)
- [ ] A page the role cannot view shows "Access denied" instead of content
- [ ] Nav items the role has no permission for are hidden
- [ ] Admin on a store route sees "Back to Admin" link; staff does not

---

## 3. Sidebar & Navigation

- [ ] Header shows "Store POS" or "Admin Panel" depending on route
- [ ] Selecting a different store (admin) reroutes to `/{storeId}/dashboard`
- [ ] Single-store user sees a plain display, not a dropdown
- [ ] Open/Close toggle button is visible on store routes and shows a confirmation modal
- [ ] Confirming open/close updates the status indicator in real time
- [ ] Active page link is highlighted with the accent colour
- [ ] User footer shows name, role, and avatar initial
- [ ] Clicking the user footer area navigates to the profile page

---

## 4. Dashboard

- [ ] Users without dashboard permission see "no permission" message
- [ ] Today's Revenue, Weekly Revenue, Avg. Order Value, Completion Rate all populate
- [ ] Cards show `...` while data is being fetched
- [ ] Refresh button re-fetches data; spinner shows while loading
- [ ] Daily revenue chart renders correctly
- [ ] Orders-by-Status chart renders
- [ ] Peak Hours chart renders; peak hour and day displayed
- [ ] Recent Orders panel shows latest orders
- [ ] Store Status card shows store name, address, and open/closed badge
- [ ] "Update Opening Hours" and "Edit Store Details" buttons navigate to settings
- [ ] POS / Takeout / Delivery order counts appear in the right panel
- [ ] Peak hour, busiest day, and monthly order count shown in Quick Insights

---

## 5. Store POS

### 5.1 Product Catalog

- [ ] Products load with stock and price for the current store
- [ ] Loader shown while fetching
- [ ] "The Store Front is Empty" illustration when no inventory exists
- [ ] Product image displays; placeholder icon shown if no image
- [ ] Price and remaining stock shown on each card
- [ ] Correct category name and colour badge on each card
- [ ] "OUT OF STOCK" overlay appears; card is not clickable
- [ ] "Low Stock" badge appears when available stock ≤ 5

### 5.2 Search & Filtering

- [ ] Typing filters products by name (case-insensitive)
- [ ] Typing a category name filters products
- [ ] "No Results Found" with clear-search button when nothing matches
- [ ] "Clear Search" resets the field and shows all products
- [ ] Category pills load dynamically with correct counts
- [ ] Clicking a category pill filters to its products
- [ ] Selecting multiple pills shows the combined results
- [ ] "All" pill clears the category filter

### 5.3 Cart & Checkout

- [ ] Clicking an in-stock product adds it to the cart panel
- [ ] Card shows in-cart quantity badge after adding
- [ ] Available stock count decreases as items are added to cart
- [ ] Products with modifier groups prompt the modifier selection modal
- [ ] Skipping the modifier modal adds the item without modifiers
- [ ] Selecting modifiers and confirming adds them; price reflects the delta
- [ ] Submitting a valid cart creates a POS order
- [ ] "Order placed" success toast appears after checkout
- [ ] Error toast appears if checkout fails
- [ ] Product stock counts update after an order completes
- [ ] A CREATE audit log entry appears for the order

---

## 6. Orders

- [ ] Users without ORDERS view permission see "Access denied"
- [ ] All store orders load with order no., type, customer, total, payment, status
- [ ] Status badges have correct colours (yellow=Pending, blue=Confirmed, etc.)
- [ ] POS / Takeout / Delivery type badges render with correct icons
- [ ] Clicking a status tab filters the table
- [ ] "All" tab shows every order
- [ ] "No orders found" shown when no orders match the filter
- [ ] "View Details" navigates to the order detail page
- [ ] Order detail page shows all items, statuses, order number, and payment info

---

## 7. Inventory (Store-Level)

- [ ] Products assigned to the store load with current stock and price
- [ ] Adding a product from the global catalog adds it to store inventory
- [ ] Changing stock value saves and reflects immediately
- [ ] Changing price saves and reflects in the POS
- [ ] Removing a product removes it from the store's inventory
- [ ] Stock/price changes produce UPDATE audit log entries

---

## 8. Kitchen / Ingredients

- [ ] Ingredient inventory for the current store loads
- [ ] Adding a global ingredient to the store works
- [ ] Changing ingredient stock or cost-per-unit saves correctly
- [ ] Reorder point can be set
- [ ] Removing an ingredient from the store works
- [ ] Logging a batch deducts ingredient stock accordingly
- [ ] Past batch usage logs are visible
- [ ] Suggested ratios are derived from usage history

---

## 9. Staff Management (Store-Level)

- [ ] All staff assigned to the current store load
- [ ] Creating a new staff member with name, email, phone, and role succeeds
- [ ] Editing a staff profile saves changes
- [ ] Deleting a staff member removes them from the list
- [ ] Role dropdown populates with available roles

---

## 10. Admin Panel

### 10.1 Manage Stores
- [ ] All stores load with name, address, and status
- [ ] Creating a store saves it and it appears in the list
- [ ] Editing a store's details saves correctly
- [ ] Admin can open/close any store

### 10.2 Product Catalog (Global)
- [ ] Global product catalog loads
- [ ] Adding a product with name, category, and optional image works
- [ ] Uploading a product image stores it and shows a preview
- [ ] Editing name, description, category, image saves
- [ ] Deleting a product removes it globally
- [ ] Assigning ingredients with quantities to a product saves the recipe

### 10.3 Ingredients (Global)
- [ ] Global ingredient catalog loads
- [ ] Adding name and unit creates successfully
- [ ] Name/unit changes save
- [ ] Deleting an ingredient removes it globally

### 10.4 Modifiers
- [ ] All modifier groups load
- [ ] Creating a group with name, description, required flag, max selections works
- [ ] Group fields save correctly on edit
- [ ] Deleting a group removes it
- [ ] Adding a modifier option (name, price delta) to a group works
- [ ] Toggling a modifier's availability updates it
- [ ] Assigning modifier groups to a product saves and prompts in POS

### 10.5 Inventory Monitor
- [ ] Inventory overview across all stores loads
- [ ] Products below reorder point are flagged

### 10.6 User Management
- [ ] All platform users load
- [ ] Changing a user's role updates their access

### 10.7 Role Management
- [ ] All roles and their permission sets load
- [ ] Toggling view/edit permissions for a page saves and takes effect

---

## 11. Settings (Store)

- [ ] Name, address, and other fields are pre-filled and editable
- [ ] Opening hours can be set per day and saved
- [ ] Saving updates the store and audits the change

---

## 12. Audit Logs

- [ ] All audit events for the store/admin load in the table
- [ ] Action, table, record ID, description, and timestamp are visible
- [ ] LOGIN/LOGOUT events appear with the correct user
- [ ] CREATE/UPDATE/DELETE events appear for data-changing actions

---

## 13. Profile

- [ ] User's current name, phone, and avatar shown
- [ ] Changing name/phone saves and appears in the sidebar footer
- [ ] Uploading a new avatar updates it across the app

---

## 14. Notifications

- [ ] Bell icon in the top bar shows unread count
- [ ] Clicking the bell opens the notifications panel
- [ ] Marking a notification read clears the badge

---

## 15. General UX & Edge Cases

- [ ] Dashboard shows "No Store Selected" when no store context exists
- [ ] Failed data loads show an error message with a retry button
- [ ] Spinners/skeletons shown during all async operations
- [ ] Layout is usable at 1366×768 and 1920×1080
- [ ] All monetary values formatted as `₱X,XXX.XX`
- [ ] Order dates show as `Mon DD, HH:MM AM/PM`
- [ ] Destructive actions (delete, sign out, store toggle) require a confirmation modal
