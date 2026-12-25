-- Chạy trong Neon SQL Editor để dọn đơn test spam (MINH MINH TEST)
-- Bước 1: Kiểm tra số lượng trước khi xóa
SELECT COUNT(*) AS spam_orders_count
FROM storage_orders o
WHERE o.status = 'PENDING_DROP_OFF'
  AND EXISTS (
    SELECT 1 FROM storage_items i
    WHERE i.order_id = o.id AND i.item_name ILIKE '%MINH MINH TEST%'
  );

-- Bước 2: Xóa các đơn spam (chỉ giữ lại đơn hợp lệ)
DELETE FROM storage_orders o
WHERE o.status = 'PENDING_DROP_OFF'
  AND EXISTS (
    SELECT 1 FROM storage_items i
    WHERE i.order_id = o.id AND i.item_name ILIKE '%MINH MINH TEST%'
  );
