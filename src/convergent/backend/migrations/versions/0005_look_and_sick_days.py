"""children: what the buddy wears, and the days a parent marked as sick days

Revision ID: 0005_look_and_sick_days
Revises: 0004_care
Create Date: 2026-11-29
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = '0005_look_and_sick_days'
down_revision = '0004_care'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('children', schema=None) as batch_op:
        batch_op.add_column(sa.Column('look', sa.JSON(), nullable=True))
        batch_op.add_column(sa.Column('sick_days', sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('children', schema=None) as batch_op:
        batch_op.drop_column('sick_days')
        batch_op.drop_column('look')
