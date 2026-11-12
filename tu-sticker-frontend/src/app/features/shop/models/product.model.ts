export interface Product {
    _id: string;
    name: string;
    slug: string;
    description: string;
    price: number;
    category: string;
    images: string[];
    isActive: boolean;
    isCustomizable: boolean;
    customizationSelectionMode?: 'single' | 'multiple';
    customizations?: ProductCustomization[];
    inventoryManaged?: boolean;
    stock?: number | null;
    stockAlertThreshold?: number;
    requiresSupplierFallback?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export type ProductCustomizationInputType = 'none' | 'text' | 'file';

export interface ProductCustomization {
    name: string;
    value: number;
    inputType: ProductCustomizationInputType;
    required: boolean;
}

export interface ProductCreateRequest {
    name: string;
    description: string;
    price: number;
    category: string;
    images?: string[];
    isCustomizable: boolean;
    customizationSelectionMode?: 'single' | 'multiple';
    customizations?: ProductCustomization[];
}

export interface ProductUpdateRequest {
    name?: string;
    description?: string;
    price?: number;
    category?: string;
    images?: string[];
    isActive?: boolean;
    isCustomizable?: boolean;
    customizationSelectionMode?: 'single' | 'multiple';
    customizations?: ProductCustomization[];
    inventoryManaged?: boolean;
    stockAlertThreshold?: number;
    requiresSupplierFallback?: boolean;
}

export interface ProductImageUploadResponse {
    images: string[];
}
