import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Category } from '../../models/category.model';
import { AdminCategoryService } from '../../services/admin-category.service';

@Component({
    selector: 'app-categories-admin',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './categories-admin.html',
    styleUrl: './categories-admin.scss',
})
export class CategoriesAdminComponent implements OnInit {
    categories: Category[] = [];
    loading = true;
    saving = false;
    showForm = false;
    loadError = '';
    formError = '';
    searchTerm = '';
    selectedStatus = 'all';
    busyCategoryId: string | null = null;
    editingCategory: Category | null = null;
    draft = this.emptyDraft();

    constructor(
        private readonly categoryService: AdminCategoryService,
        private readonly changeDetector: ChangeDetectorRef,
    ) { }

    ngOnInit(): void {
        this.loadCategories();
    }

    get filteredCategories(): Category[] {
        const term = this.searchTerm.trim().toLocaleLowerCase();
        return this.categories.filter((category) => {
            const matchesTerm = !term || [category.name, category.slug, category.description ?? '']
                .some((value) => value.toLocaleLowerCase().includes(term));
            const matchesStatus = this.selectedStatus === 'all'
                || (this.selectedStatus === 'active' ? category.isActive : !category.isActive);
            return matchesTerm && matchesStatus;
        });
    }

    openCreateForm(): void {
        this.editingCategory = null;
        this.draft = this.emptyDraft();
        this.formError = '';
        this.showForm = true;
    }

    openEditForm(category: Category): void {
        this.editingCategory = category;
        this.draft = { name: category.name, description: category.description ?? '' };
        this.formError = '';
        this.showForm = true;
    }

    closeForm(): void {
        if (this.saving) {
            return;
        }
        this.showForm = false;
        this.editingCategory = null;
    }

    saveCategory(): void {
        const name = this.draft.name.trim();
        if (!name) {
            this.formError = 'El nombre de la categoría es obligatorio.';
            return;
        }

        this.saving = true;
        this.formError = '';
        const payload = {
            name,
            description: this.draft.description?.trim() ?? '',
        };
        const request = this.editingCategory
            ? this.categoryService.updateCategory(this.editingCategory._id, payload)
            : this.categoryService.createCategory(payload);

        request.subscribe({
            next: (category) => {
                this.categories = this.editingCategory
                    ? this.categories.map((existing) => existing._id === category._id ? category : existing)
                    : [...this.categories, category].sort((left, right) => left.name.localeCompare(right.name));
                this.showForm = false;
                this.editingCategory = null;
                this.saving = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.formError = 'No se pudo guardar la categoría. Verifica el nombre y vuelve a intentarlo.';
                this.saving = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    deactivateCategory(category: Category): void {
        if (!window.confirm(`¿Desactivar la categoría "${category.name}"?`)) {
            return;
        }

        this.busyCategoryId = category._id;
        this.categoryService.deactivateCategory(category._id).subscribe({
            next: () => {
                this.setCategoryActive(category, false);
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudo desactivar la categoría. Intenta nuevamente.';
                this.busyCategoryId = null;
                this.changeDetector.markForCheck();
            },
        });
    }

    reactivateCategory(category: Category): void {
        this.busyCategoryId = category._id;
        this.categoryService.updateCategory(category._id, { isActive: true }).subscribe({
            next: (updatedCategory) => {
                this.replaceCategory(updatedCategory);
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudo reactivar la categoría. Intenta nuevamente.';
                this.busyCategoryId = null;
                this.changeDetector.markForCheck();
            },
        });
    }

    private loadCategories(): void {
        this.loading = true;
        this.loadError = '';
        this.categoryService.getAllCategories().subscribe({
            next: (categories) => {
                this.categories = categories;
                this.loading = false;
                this.changeDetector.markForCheck();
            },
            error: () => {
                this.loadError = 'No se pudieron cargar las categorías. Verifica tu sesión e intenta nuevamente.';
                this.loading = false;
                this.changeDetector.markForCheck();
            },
        });
    }

    private setCategoryActive(category: Category, isActive: boolean): void {
        this.replaceCategory({ ...category, isActive });
    }

    private replaceCategory(category: Category): void {
        this.categories = this.categories
            .map((existing) => existing._id === category._id ? category : existing)
            .sort((left, right) => left.name.localeCompare(right.name));
        this.busyCategoryId = null;
        this.loadError = '';
    }

    private emptyDraft(): { name: string; description: string } {
        return { name: '', description: '' };
    }
}
