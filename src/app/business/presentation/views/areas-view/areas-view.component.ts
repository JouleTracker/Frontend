import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { AreasStore, AreaMetrics } from '../../../application/areas.store';
import { Area } from '../../../domain/model/area.entity';
import {
  parseNotificationRecipients,
  notificationRecipientsValidator
} from '../../../domain/model/notification-recipients';
import { AreaResource } from '../../../infrastructure/area-response';
import { AreasComparisonChartComponent } from '../../components/areas-comparison-chart/areas-comparison-chart.component';

@Component({
  selector: 'app-areas-view',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatIconModule,
    TranslatePipe,
    AreasComparisonChartComponent
  ],
  templateUrl: './areas-view.component.html',
  styleUrls: ['./areas-view.component.css']
})
export class AreasViewComponent {
  private readonly fb = inject(FormBuilder);
  readonly store = inject(AreasStore);

  readonly showModal = signal<boolean>(false);
  readonly isEditing = signal<boolean>(false);
  readonly editingAreaId = signal<number | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly formError = signal<string | null>(null);

  readonly showDeleteModal = signal<boolean>(false);
  readonly areaToDelete = signal<Area | null>(null);

  readonly recipientChips = signal<string[]>([]);
  readonly recipientDraft = signal<string>('');

  readonly availableIcons: string[] = [
    'storefront',
    'restaurant',
    'business_center',
    'local_laundry_service',
    'bathtub',
    'meeting_room',
    'warehouse',
    'inventory_2',
    'kitchen',
    'coffee'
  ];

  readonly availableFloors: string[] = ['Piso 1', 'Piso 2', 'Piso 3', 'Sótano', 'Azotea'];

  private readonly floorKeyMap: Record<string, string> = {
    'Piso 1': 'AREAS.FLOOR_1',
    'Piso 2': 'AREAS.FLOOR_2',
    'Piso 3': 'AREAS.FLOOR_3',
    'Sótano': 'AREAS.FLOOR_BASEMENT',
    'Azotea': 'AREAS.FLOOR_ROOF',
  };

  getFloorKey(floor: string): string {
    return this.floorKeyMap[floor] ?? floor;
  }

  readonly form = this.fb.group({
    name: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)]
    }),
    floor: new FormControl<string>('Piso 1', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    notificationRecipients: new FormControl<string>('', {
      nonNullable: true,
      validators: [notificationRecipientsValidator]
    }),
    description: new FormControl<string>('', { nonNullable: true }),
    icon: new FormControl<string>('storefront', { nonNullable: true })
  });

  openCreateModal(): void {
    this.isEditing.set(false);
    this.editingAreaId.set(null);
    this.formError.set(null);
    this.recipientChips.set([]);
    this.recipientDraft.set('');
    this.form.reset({
      name: '',
      floor: 'Piso 1',
      notificationRecipients: '',
      description: '',
      icon: 'storefront'
    });
    this.showModal.set(true);
  }

  openEditModal(area: Area): void {
    this.isEditing.set(true);
    this.editingAreaId.set(area.id);
    this.formError.set(null);
    this.recipientChips.set([...area.notificationRecipients]);
    this.recipientDraft.set('');
    this.form.patchValue({
      name: area.name,
      floor: area.floor,
      notificationRecipients: area.notificationRecipients.join(', '),
      description: area.description,
      icon: area.icon
    });
    this.showModal.set(true);
  }

  isEmailValid(email: string): boolean {
    return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  onRecipientDraftChange(value: string): void {
    if (/[,;\n]/.test(value)) {
      this.commitRecipientsText(value);
      this.recipientDraft.set('');
      return;
    }
    this.recipientDraft.set(value);
    this.syncRecipientsControl(value);
  }

  onRecipientKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
      const draft = this.recipientDraft().trim();
      if (draft) {
        event.preventDefault();
        this.addRecipientFromDraft();
      } else if (event.key !== 'Enter') {
        event.preventDefault();
      }
    } else if (event.key === 'Backspace' && !this.recipientDraft() && this.recipientChips().length > 0) {
      const chips = this.recipientChips();
      this.removeRecipientChip(chips[chips.length - 1]);
    }
  }

  addRecipientFromDraft(): void {
    const draft = this.recipientDraft().trim();
    if (!draft) return;
    this.commitRecipientsText(draft);
    this.recipientDraft.set('');
  }

  removeRecipientChip(email: string): void {
    this.recipientChips.update((list) => list.filter((e) => e !== email));
    this.syncRecipientsControl(this.recipientDraft());
  }

  private commitRecipientsText(raw: string): void {
    const parsed = parseNotificationRecipients(raw);
    if (parsed.length === 0) return;
    this.recipientChips.update((prev) => [...new Set([...prev, ...parsed])]);
    this.syncRecipientsControl('');
  }

  private syncRecipientsControl(draft: string): void {
    const combined = [...this.recipientChips(), ...parseNotificationRecipients(draft)];
    const unique = [...new Set(combined)];
    this.form.controls.notificationRecipients.setValue(unique.join(', '));
    this.form.controls.notificationRecipients.markAsTouched();
    this.form.controls.notificationRecipients.updateValueAndValidity();
  }

  closeModal(): void {
    if (this.isSubmitting()) return;
    this.showModal.set(false);
    this.isSubmitting.set(false);
    this.formError.set(null);
  }

  saveArea(): void {
    this.addRecipientFromDraft();

    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.formError.set(null);

    const formValues = this.form.getRawValue();
    const payload: Partial<AreaResource> = {
      name: formValues.name.trim(),
      floor: formValues.floor,
      notificationRecipients: parseNotificationRecipients(
        formValues.notificationRecipients
      ),
      description: formValues.description.trim(),
      icon: formValues.icon
    };

    if (this.isEditing() && this.editingAreaId()) {
      this.store.updateArea(this.editingAreaId()!, payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.closeModal();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.formError.set(err.message);
        }
      });
    } else {
      this.store.createArea(payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.closeModal();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.formError.set(err.message);
        }
      });
    }
  }

  openDeleteModal(area: Area): void {
    this.areaToDelete.set(area);
    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {
    this.areaToDelete.set(null);
    this.showDeleteModal.set(false);
  }

  confirmDelete(): void {
    const area = this.areaToDelete();
    if (!area) return;

    this.store.deleteArea(area.id).subscribe({
      next: () => {
        this.closeDeleteModal();
      },
      error: (err) => {
        console.error('Error al eliminar área:', err);
        this.closeDeleteModal();
      }
    });
  }
}
