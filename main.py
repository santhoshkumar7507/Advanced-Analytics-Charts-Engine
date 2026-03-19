from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
import uuid

app = FastAPI()

# Database Mock (In-Memory for demonstration purposes without requiring a Redis server on Windows)
inventory_db = {
    "1": {"id": "1", "name": "MacBook Pro M3", "price": 1999.00, "quantity": 15, "category": "Electronics", "status": "In Stock"},
    "2": {"id": "2", "name": "Ergonomic Chair", "price": 299.00, "quantity": 4, "category": "Furniture", "status": "Low Stock"},
    "3": {"id": "3", "name": "Wireless Mechanical Keyboard", "price": 149.00, "quantity": 0, "category": "Accessories", "status": "Out of Stock"},
    "4": {"id": "4", "name": "4K Ultra HD Monitor", "price": 499.00, "quantity": 25, "category": "Electronics", "status": "In Stock"},
}

class ItemCreate(BaseModel):
    name: str
    price: float
    quantity: int
    category: str

class ItemUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    quantity: Optional[int] = None
    category: Optional[str] = None

@app.get("/api/inventory")
async def get_inventory():
    return list(inventory_db.values())

@app.post("/api/inventory")
async def create_item(item: ItemCreate):
    item_id = str(uuid.uuid4())[:8]
    status = "Out of Stock" if item.quantity == 0 else "Low Stock" if item.quantity < 5 else "In Stock"
    new_item = {
        "id": item_id,
        "name": item.name,
        "price": item.price,
        "quantity": item.quantity,
        "category": item.category,
        "status": status
    }
    inventory_db[item_id] = new_item
    return new_item

@app.put("/api/inventory/{item_id}")
async def update_item(item_id: str, item: ItemUpdate):
    if item_id not in inventory_db:
        raise HTTPException(status_code=404, detail="Item not found")
    
    current_item = inventory_db[item_id]
    
    if item.name is not None: current_item["name"] = item.name
    if item.price is not None: current_item["price"] = item.price
    if item.quantity is not None: 
        current_item["quantity"] = item.quantity
        current_item["status"] = "Out of Stock" if item.quantity == 0 else "Low Stock" if item.quantity < 5 else "In Stock"
    if item.category is not None: current_item["category"] = item.category
        
    inventory_db[item_id] = current_item
    return current_item

@app.delete("/api/inventory/{item_id}")
async def delete_item(item_id: str):
    if item_id not in inventory_db:
        raise HTTPException(status_code=404, detail="Item not found")
    del inventory_db[item_id]
    return {"detail": "Item deleted successfully"}

# Mount the static frontend
# We mount this last so the /api endpoints are registered first
app.mount("/", StaticFiles(directory="static", html=True), name="static")
